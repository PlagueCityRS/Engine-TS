import LoggerServer from '#/server/logger/LoggerServer.js';

const server = new LoggerServer();
await server.start();
