const checkerModules = [
  'allowed.js', 'bounds.js', 'browser-check.js', 'finding-message.js', 'hints.js',
  'profiles.js', 'references.js', 'relationships.js', 'settings.js', 'types.js',
];

export const uiFiles = [
  ['index.html', 'ui/index.html', 'text/html'],
  ['app.js', 'ui/app.js', 'text/javascript'],
  ['style.css', 'ui/style.css', 'text/css'],
  ['Geist.woff2', 'ui/Geist.woff2', 'font/woff2'],
  ['LICENSE.txt', 'LICENSE', 'text/plain'],
  ['Geist-OFL.txt', 'ui/Geist-OFL.txt', 'text/plain'],
  ...checkerModules.map(name => ['core/' + name, 'src/' + name, 'text/javascript']),
];
