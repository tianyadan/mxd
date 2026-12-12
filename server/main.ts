import { gameServer, lanUrls } from './http';
const port = Number(process.env.PORT ?? 4173);
const host = process.env.HOST ?? '0.0.0.0';
const database = process.env.MOSS_DB || 'data/moss.sqlite';
const { server, stop } = gameServer(database);
server.on('error', (error) => {
  console.error('启动失败', error.message);
  stop();
  process.exitCode = 1;
});
server.listen(port, host, () => {
  const address = server.address();
  if (!address || typeof address === 'string') return;
  console.log('苔光投手 · H5 营地   http://' + (host === '0.0.0.0' ? '127.0.0.1' : host) + ':' + address.port);
  if (host === '0.0.0.0') for (const url of lanUrls(address.port)) console.log('局域网   ' + url);
  console.log('SQLite   ' + database);
});
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
