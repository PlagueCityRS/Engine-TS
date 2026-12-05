import LoginServer from '#/server/login/LoginServer.js';

const server = new LoginServer();
await server.start();
