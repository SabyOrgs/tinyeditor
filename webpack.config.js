const defaultsDeep = require('lodash.defaultsdeep');
const fs = require('fs');
const path = require('path');
const webpack = require('webpack');

// Plugins
const CopyWebpackPlugin = require('copy-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');

// PostCss
const autoprefixer = require('autoprefixer');
const postcssVars = require('postcss-simple-vars');
const postcssImport = require('postcss-import');

const {APP_NAME} = require('./src/lib/brand');

const root = process.env.ROOT || '';
if (root.length > 0 && !root.endsWith('/')) {
    throw new Error('If ROOT is defined, it must have a trailing slash.');
}

const htmlWebpackPluginCommon = {
    root: root,
    meta: JSON.parse(process.env.EXTRA_META || '{}'),
    APP_NAME
};

// When this changes, the path for all JS files will change, bypassing any HTTP caches
const CACHE_EPOCH = 'pentapod';

const base = {
    mode: process.env.NODE_ENV === 'production' ? 'production' : 'development',
    devtool: process.env.SOURCEMAP || (process.env.NODE_ENV === 'production' ? false : 'cheap-module-source-map'),
    devServer: {
        static: false,
        host: '0.0.0.0',
        allowedHosts: 'all',
        client: {
            overlay: false
        },
        compress: true,
        port: process.env.PORT || 8601,
        headers: {
            // Enable SharedArrayBuffer
            'Document-Isolation-Policy': 'isolate-and-credentialless'
        },
        // allows ROUTING_STYLE=wildcard to work properly
        historyApiFallback: {
            rewrites: [
                {from: /^\/\d+\/?$/, to: '/index.html'},
                {from: /^\/\d+\/fullscreen\/?$/, to: '/fullscreen.html'},
                {from: /^\/\d+\/editor\/?$/, to: '/editor.html'},
                {from: /^\/\d+\/embed\/?$/, to: '/embed.html'},
                {from: /^\/addons\/?$/, to: '/addons.html'}
            ]
        }
    },
    output: {
        filename: (
            process.env.NODE_ENV === 'production' ? `js/${CACHE_EPOCH}/[name].[contenthash].js` : 'js/[name].js'
        ),
        chunkFilename: (
            process.env.NODE_ENV === 'production' ? `js/${CACHE_EPOCH}/[name].[contenthash].js` : 'js/[name].js'
        ),
        publicPath: root
    },
    performance: {
        hints: false
    },
    ignoreWarnings: [
        {
            module: /react-virtualized/,
            message: /bpfrpt_proptype_WindowScroller/
        }
    ],
    resolve: {
        symlinks: false,
        alias: {
            'text-encoding$': path.resolve(__dirname, 'src/lib/tw-text-encoder')
        }
    },
    snapshot: {
        unmanagedPaths: [
            /[\\/]node_modules[\\/](@turbowarp[\\/])?scratch-/
        ]
    },
    module: {
        rules: [{
            test: /\.jsx?$/,
            loader: 'babel-loader',
            include: [
                path.resolve(__dirname, 'src'),
                /node_modules[\\/]scratch-[^\\/]+[\\/]src/,
                /node_modules[\\/](htmlparser2|domhandler|domutils|dom-serializer|entities)[\\/]/,
                /node_modules[\\/]pify/,
                /node_modules[\\/]@vernier[\\/]godirect/
            ],
            options: {
                // Explicitly disable babelrc so we don't catch various config
                // in much lower dependencies.
                babelrc: false,
                overrides: [{
                    test: [
                        path.resolve(__dirname, 'src'),
                        /node_modules[\\/]scratch-paint[\\/]src/
                    ],
                    plugins: [
                        ['formatjs', {
                            onMsgExtracted: (filename, messages) => {
                                if (messages.length === 0) return;
                                const outputPath = path.join(
                                    __dirname, 'translations/messages', path.relative(__dirname, filename)
                                ).replace(/\.jsx?$/, '.json');
                                fs.mkdirSync(path.dirname(outputPath), {recursive: true});
                                fs.writeFileSync(outputPath, JSON.stringify(messages, null, 2));
                            }
                        }]
                    ]
                }],
                presets: [
                    '@babel/preset-env',
                    ['@babel/preset-react', {runtime: 'classic'}]
                ]
            }
        },
        {
            test: /\.css$/,
            use: [{
                loader: 'style-loader'
            }, {
                loader: 'css-loader',
                options: {
                    modules: {
                        localIdentName: '[name]_[local]_[hash:base64:5]',
                        namedExport: false,
                        exportLocalsConvention: 'camelCase'
                    },
                    importLoaders: 1,
                    sourceMap: false
                }
            }, {
                loader: 'postcss-loader',
                options: {
                    postcssOptions: {
                        plugins: [
                            postcssImport,
                            postcssVars,
                            autoprefixer
                        ]
                    }
                }
            }]
        }]
    },
    plugins: [
        new CopyWebpackPlugin({
            patterns: [
                {
                    from: 'node_modules/scratch-blocks/media',
                    to: 'static/blocks-media/default'
                },
                {
                    from: 'node_modules/scratch-blocks/media',
                    to: 'static/blocks-media/high-contrast'
                },
                {
                    from: 'src/lib/themes/blocks/high-contrast-media/blocks-media',
                    to: 'static/blocks-media/high-contrast',
                    force: true
                }
            ]
        })
    ]
};

if (!process.env.CI) {
    base.plugins.push(new webpack.ProgressPlugin());
}

module.exports = [
    // to run editor examples
    defaultsDeep({}, base, {
        entry: {
            academy: './src/academy/index.jsx'
        },
        output: {
            path: path.resolve(__dirname, 'build'),
            clean: true
        },
        module: {
            rules: base.module.rules.concat([
                {
                    resourceQuery: /raw/,
                    type: 'asset/source'
                },
                {
                    test: /\.(svg|png|wav|mp3|gif|jpg|woff2|hex)$/,
                    type: 'asset',
                    parser: {
                        dataUrlCondition: {
                            maxSize: 2048
                        }
                    },
                    generator: {
                        filename: 'static/assets/[contenthash][ext]'
                    }
                }
            ])
        },
        optimization: {
            minimizeOptions: {
                javascript: {
                    ecma: 2017,
                    compress: {passes: 2}
                }
            },
            splitChunks: {
                chunks: 'all',
                minChunks: 2,
                minSize: 50000,
                maxInitialRequests: 5
            }
        },
        plugins: base.plugins.concat([
            new webpack.DefinePlugin({
                'process.env.DEBUG': Boolean(process.env.DEBUG),
                'process.env.ENABLE_SERVICE_WORKER': JSON.stringify(process.env.ENABLE_SERVICE_WORKER || ''),
                'process.env.ROOT': JSON.stringify(root),
                'process.env.ACADEMY_HOSTS': JSON.stringify(process.env.ACADEMY_HOSTS || 'http://127.0.0.1:8090'),
                'process.env.ACADEMY_COMMIT': JSON.stringify(process.env.ACADEMY_COMMIT || 'development'),
                'process.env.ACADEMY_TEST': JSON.stringify(process.env.ACADEMY_TEST || ''),
                'process.env.ROUTING_STYLE': JSON.stringify(process.env.ROUTING_STYLE || 'filehash'),
                'process.env.ENABLE_WINDCHIMES': JSON.stringify(process.env.ENABLE_WINDCHIMES || '')
            }),
            new HtmlWebpackPlugin({
                template: 'src/academy/index.ejs',
                filename: 'index.html',
                ...htmlWebpackPluginCommon
            }),
            new HtmlWebpackPlugin({
                chunks: [],
                template: 'src/academy/source.ejs',
                filename: 'source.html',
                repository: process.env.ACADEMY_REPOSITORY || '',
                commit: process.env.ACADEMY_COMMIT || 'development'
            }),
            new CopyWebpackPlugin({
                patterns: [
                    {
                        from: 'static',
                        to: ''
                    }
                ]
            })
        ])
    })
];
