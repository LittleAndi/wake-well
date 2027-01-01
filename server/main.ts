import { createApi } from './server.ts';

const { LOG_FOLDER = './data', PORT = '8081', DEV_USER } = process.env;

const server = createApi(LOG_FOLDER, DEV_USER).listen(Number(PORT), () => console.log(`Listening on ${PORT}`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
