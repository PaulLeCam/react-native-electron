module.exports = [
  {
    test: /\.js$/,
    exclude: /(node_modules)/,
    use: {
      loader: 'swc-loader',
      options: {
        jsc: {
          parser: {
            syntax: 'ecmascript',
            jsx: true,
          },
          transform: {
            react: {
              runtime: 'automatic',
            },
          },
        },
        env: {
          targets: 'Electron >= 40',
        },
      },
    },
  },
  {
    test: /\.node$/,
    use: 'node-loader',
  },
]
