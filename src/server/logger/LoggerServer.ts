import { WebSocket, WebSocketServer } from 'ws';

// import { db, toDbDate } from '#/db/query.js';
import { SessionLog as Log } from '#/engine/entity/tracking/SessionLog.js';
import { WealthTransactionEvent } from '#/engine/entity/tracking/WealthEvent.js';
import Environment from '#/util/Environment.js';
import { printException, printInfo } from '#/util/Logger.js';
import { dbService } from '#/db/DatabaseService.js';
import { Character, InputReport, OffenceReport, SessionLog, SessionWealth } from '#/db/schema/SchemaExports.js';

export default class LoggerServer {
    private server: WebSocketServer;

    constructor() {
        this.server = new WebSocketServer({ port: Environment.logger.port, host: '0.0.0.0' }, () => {
            printInfo(`Logger server listening on port ${Environment.logger.port}`);
        });

        this.server.on('connection', (socket: WebSocket) => {
            socket.on('message', async (data: Buffer) => {
                try {
                    const msg = JSON.parse(data.toString());
                    const { type } = msg;

                    switch (type) {
                        case 'session_log': {
                            const { logs } = msg;

                            const em = dbService.fork();

                            const schemaLogs = logs.map((x: Log) => {
                                const log = new SessionLog();
                                log.session_uuid = x.session_uuid;
                                log.timestamp = new Date(x.timestamp);
                                log.coord = x.coord;
                                log.event = x.event;
                                log.event_type = x.event_type;

                                return log;
                            });

                            await em.insertMany(SessionLog, schemaLogs);

                            // const schemaLogs = logs.map((x: SessionLog) => ({
                            //     session_uuid: x.session_uuid,
                            //     timestamp: toDbDate(x.timestamp),
                            //     coord: x.coord,
                            //     event: x.event,
                            //     event_type: x.event_type
                            // }));

                            // await db.insertInto('session_log').values(schemaLogs).execute();
                            break;
                        }
                        case 'wealth_event': {
                            const { events } = msg;

                            const em = dbService.fork();

                            const schemaEvents = events.map((x: WealthTransactionEvent) => {
                                const event = new SessionWealth();
                                event.session_uuid = x.session_uuid;
                                event.timestamp = new Date(x.timestamp);
                                event.coord = x.coord;
                                event.event_type = x.event_type;

                                event.character_items = JSON.stringify(x.account_items);
                                event.character_value = x.account_value;

                                event.recipient_session = x.recipient_session === undefined ? null : x.recipient_session;
                                event.recipient_items = x.recipient_items ? JSON.stringify(x.recipient_items) : null;
                                event.recipient_value = x.recipient_value === undefined ? null : x.recipient_value;

                                return event;
                            });

                            await em.insertMany(SessionWealth, schemaEvents);

                            // const schemaEvents = events.map((x: WealthTransactionEvent) => ({
                            //     session_uuid: x.session_uuid,
                            //     timestamp: toDbDate(x.timestamp),
                            //     coord: x.coord,
                            //     event_type: x.event_type,

                            //     account_items: JSON.stringify(x.account_items),
                            //     account_value: x.account_value,

                            //     recipient_session: x.recipient_session,
                            //     recipient_items: x.recipient_items ? JSON.stringify(x.recipient_items) : null,
                            //     recipient_value: x.recipient_value
                            // }));

                            // await db.insertInto('session_wealth').values(schemaEvents).execute();
                            break;
                        }
                        case 'report': {
                            const { world, profile, username, session_uuid, timestamp, coord, offender, reason, moderatorMute } = msg;

                            const em = dbService.fork();

                            const character = await em.findOneOrFail(Character, { username });

                            em.create(OffenceReport, {
                                datetime: new Date(timestamp),
                                pModMute: moderatorMute,
                                reporter: character,
                                reported: offender,
                                profile,
                                uuid: session_uuid,
                                world,
                                coord,
                                reason,
                                reviewed: false
                            });

                            await em.flush();

                            // await db
                            //     .insertInto('report')
                            //     .values({
                            //         session_uuid,
                            //         timestamp: toDbDate(timestamp),
                            //         coord,
                            //         offender,
                            //         reason
                            //     })
                            //     .execute();

                            break;
                        }
                        case 'input_track': {
                            const { session_uuid, timestamp, buf } = msg;

                            const em = dbService.fork();

                            em.create(InputReport, {
                                session_uuid,
                                timestamp: new Date(timestamp),
                                data: Buffer.from(buf, 'base64')
                            });

                            await em.flush();

                            // await db
                            //     .insertInto('input_report')
                            //     .values({
                            //         session_uuid,
                            //         timestamp: toDbDate(timestamp),
                            //         data: Buffer.from(buf, 'base64')
                            //     })
                            //     .execute();
                            break;
                        }
                    }
                } catch (err) {
                    printException('[Logger]: Failed to handle message', err);
                }
            });

            socket.on('close', () => {});
            socket.on('error', () => {});
        });
    }

    async start() {
        await dbService.init();
    }
}
