import fs from 'fs';
import fsp from 'fs/promises';

import * as bcrypt from 'bcrypt-ts';
import { WebSocket, WebSocketServer } from 'ws';

// import { db, toDbDate } from '#/db/query.js';
import Player from '#/engine/entity/Player.js';
import { PlayerLoading } from '#/engine/entity/PlayerLoading.js';
import { PlayerStatEnabled } from '#/engine/entity/PlayerStat.js';
import Packet from '#/io/Packet.js';
import Environment from '#/util/Environment.js';
import { toSafeName } from '#/util/JString.js';
import { printInfo } from '#/util/Logger.js';
import { startManagementWeb } from '#/web.js';
import InvType from '#/cache/config/InvType.js';
import { dbService } from '#/db/DatabaseService.js';
import { Character, HiscoreLarge, Hiscore, CharacterLogin, IpBan, Session } from '#/db/schema/SchemaExports.js';

async function updateHiscores(character: Character | null, player: Player, profile: string) {
    if (!character) return;

    if (character.staffmodlevel > 1) {
        return;
    }

    if (character.bannedUntil && character.bannedUntil >= new Date()) {
        return;
    }

    // const insert = [];
    // const update = [];

    let totalXp = 0;
    let totalLevel = 0;
    for (let i = 0; i < player.stats.length; i++) {
        if (!PlayerStatEnabled[i]) {
            continue;
        }

        totalXp += player.stats[i];
        totalLevel += player.baseLevels[i];
    }

    const em = dbService.fork();

    await em.transactional(async tx => {
        const existing = await tx.findOne(HiscoreLarge, {
            character,
            profile,
            type: 0
        });

        if (!existing) {
            await tx.insert(HiscoreLarge, {
                character,
                profile,
                type: 0,
                level: totalLevel,
                value: totalXp,
                date: new Date()
            });
            return;
        }

        if (existing.value !== totalXp) {
            await tx.nativeUpdate(
                HiscoreLarge,
                {
                    character,
                    profile,
                    type: 0
                },
                {
                    level: totalLevel,
                    value: totalXp,
                    date: new Date()
                }
            );
        }
    });

    await em.transactional(async txEm => {
        const existingRows = await txEm.find(Hiscore, {
            character,
            profile
        });

        // Key by `type` so lookups inside the stat loop are O(1) instead of per-stat DB queries
        const existingByType = new Map<number, Hiscore>();
        for (const row of existingRows) {
            existingByType.set(row.type, row);
        }

        const toInsert: Array<{
            character: Character;
            profile: string;
            type: number;
            level: number;
            value: number;
        }> = [];

        const toUpdate: Array<{
            type: number;
            level: number;
            value: number;
            date: Date;
        }> = [];

        for (let stat = 0; stat < player.stats.length; stat++) {
            if (!PlayerStatEnabled[stat]) {
                continue;
            }

            if (player.baseLevels[stat] >= 15) {
                const hiscoreType = stat + 1;
                const nextLevel = player.baseLevels[stat];
                const nextValue = player.stats[stat];
                const existing = existingByType.get(hiscoreType);

                if (!existing) {
                    toInsert.push({
                        character,
                        profile,
                        type: hiscoreType,
                        level: nextLevel,
                        value: nextValue
                    });
                } else if (existing.value !== nextValue) {
                    toUpdate.push({
                        type: hiscoreType,
                        level: nextLevel,
                        value: nextValue,
                        date: new Date()
                    });
                }
            }
        }

        if (toInsert.length > 0) {
            await txEm.insertMany(Hiscore, toInsert);
        }

        for (const item of toUpdate) {
            await txEm.nativeUpdate(
                Hiscore,
                {
                    character,
                    profile,
                    type: item.type
                },
                {
                    level: item.level,
                    value: item.value,
                    date: item.date
                }
            );
        }
    });

    // const existing = await db.selectFrom('hiscore_large').select('type').select('value').where('account_id', '=', account.id).where('type', '=', 0).where('profile', '=', profile).executeTakeFirst();
    // if (existing && existing.value !== totalXp) {
    //     await db
    //         .updateTable('hiscore_large')
    //         .set({
    //             type: 0,
    //             level: totalLevel,
    //             value: totalXp,
    //             date: toDbDate(new Date())
    //         })
    //         .where('account_id', '=', account.id)
    //         .where('type', '=', 0)
    //         .where('profile', '=', profile)
    //         .execute();
    // } else if (!existing) {
    //     await db
    //         .insertInto('hiscore_large')
    //         .values({
    //             account_id: account.id,
    //             profile,
    //             type: 0,
    //             level: totalLevel,
    //             value: totalXp
    //         })
    //         .execute();
    // }

    // for (let stat = 0; stat < player.stats.length; stat++) {
    //     if (!PlayerStatEnabled[stat]) {
    //         continue;
    //     }

    //     if (player.baseLevels[stat] >= 15) {
    //         const hiscoreType = stat + 1;

    //         // todo: can we upsert in kysely?
    //         const existing = await db.selectFrom('hiscore').select('type').select('value').where('account_id', '=', account.id).where('type', '=', hiscoreType).where('profile', '=', profile).executeTakeFirst();
    //         if (existing && existing.value !== player.stats[stat]) {
    //             update.push({
    //                 type: hiscoreType,
    //                 level: player.baseLevels[stat],
    //                 value: player.stats[stat],
    //                 date: toDbDate(new Date())
    //             });
    //         } else if (!existing) {
    //             insert.push({
    //                 account_id: account.id,
    //                 profile,
    //                 type: hiscoreType,
    //                 level: player.baseLevels[stat],
    //                 value: player.stats[stat]
    //             });
    //         }
    //     }
    // }

    // if (insert.length > 0) {
    //     await db.insertInto('hiscore').values(insert).execute();
    // }

    // // todo: batch update query?
    // for (let i = 0; i < update.length; i++) {
    //     await db.updateTable('hiscore').set(update[i]).where('account_id', '=', account.id).where('type', '=', update[i].type).where('profile', '=', profile).execute();
    // }
}

export default class LoginServer {
    private server: WebSocketServer;
    private loginRequests: Set<string> = new Set();

    private rejectLoginForSafety(s: WebSocket, replyTo: number) {
        // Send opcode 7 ('Please try again') if something has gone wrong
        // during login attempt, which may be resolved by simply retrying.
        s.send(
            JSON.stringify({
                replyTo,
                response: 7
            })
        );
    }

    private async wouldResetSaveFile(newSaveBytes: Buffer, profile: string, username: string) {
        // check whether `save`, if saved to disk, would have reset `username`'s progress.
        // it does this by checking whether the player's tick count has gone backwards.
        if (!fs.existsSync(`data/players/${profile}/${username}.sav`)) {
            // No existing save - no problem.
            return false;
        }
        const existingSaveRaw = await fsp.readFile(`data/players/${profile}/${username}.sav`);
        const existingSave = PlayerLoading.load('tmp', new Packet(existingSaveRaw), null);
        const newSave = PlayerLoading.load('tmp', new Packet(newSaveBytes), null);
        if (existingSave.playtime > newSave.playtime) {
            // Int32, 1 per tick logged in. Should wrap only after insane amount of years.
            return true;
        }
        return false;
    }

    constructor() {
        if (Environment.login.enabled && !Environment.easyStartup) {
            startManagementWeb();
        }

        InvType.load('data/pack');

        this.server = new WebSocketServer({ port: Environment.login.port, host: '0.0.0.0' }, () => {
            printInfo(`Login server listening on port ${Environment.login.port}`);
        });

        this.server.on('connection', (s: WebSocket) => {
            s.on('message', async (data: Buffer) => {
                try {
                    const msg = JSON.parse(data.toString());
                    const { type, nodeId, nodeTime, profile } = msg;

                    if (type === 'world_startup') {
                        const em = dbService.fork();

                        await em.nativeUpdate(
                            CharacterLogin,
                            {
                                profile,
                                loggedIn: nodeId
                            },
                            {
                                loggedIn: 0,
                                loginTime: null
                            }
                        );

                        // await db
                        //     .updateTable('account_login')
                        //     .set({
                        //         logged_in: 0,
                        //         login_time: null
                        //     })
                        //     .where('logged_in', '=', nodeId)
                        //     .where('profile', '=', profile)
                        //     .execute();
                    } else if (type === 'player_login') {
                        const { nodeMembers, replyTo, username, password, uid, socket, remoteAddress, reconnecting, hasSave } = msg;
                        const safeName = toSafeName(username);

                        if (this.loginRequests.has(safeName)) {
                            s.send(
                                JSON.stringify({
                                    replyTo,
                                    response: 8
                                })
                            );
                            return;
                        }
                        this.loginRequests.add(safeName);

                        const em = dbService.fork();

                        try {
                            const ipBan = await em.findOne(IpBan, {
                                ip: remoteAddress
                            });
                            // const ipBan = await db.selectFrom('ipban').selectAll().where('ip', '=', remoteAddress).executeTakeFirst();

                            if (ipBan) {
                                s.send(
                                    JSON.stringify({
                                        replyTo,
                                        response: 7
                                    })
                                );
                                return;
                            }

                            let character = await em.findOne(
                                Character,
                                {
                                    username
                                },
                                {
                                    populate: ['clogin'],
                                    populateWhere: {
                                        clogin: { profile }
                                    }
                                }
                            );

                            // let account = await db
                            //     .selectFrom('account')
                            //     .leftJoin('account_login', join => join.onRef('account_id', '=', 'id').on('profile', '=', profile))
                            //     .where('username', '=', username)
                            //     .selectAll()
                            //     .executeTakeFirst();

                            if (!Environment.website.registration && !character) {
                                // register the user automatically

                                character = em.create(Character, {
                                    username,
                                    password: bcrypt.hashSync(password.toLowerCase(), 10),
                                    registrationIp: remoteAddress,
                                    registrationDate: new Date(),
                                    postCount: 0,
                                    staffmodlevel: 0
                                });

                                await em.flush();

                                if (!character.id) {
                                    return;
                                }

                                // const insertResult = await db
                                //     .insertInto('account')
                                //     .values({
                                //         username,
                                //         password: bcrypt.hashSync(password.toLowerCase(), 10),
                                //         registration_ip: remoteAddress,
                                //         registration_date: toDbDate(new Date())
                                //     })
                                //     .executeTakeFirst();

                                // if (typeof insertResult.insertId === 'undefined') {
                                //     return;
                                // }

                                // account = await db
                                //     .selectFrom('account')
                                //     .leftJoin('account_login', join => join.onRef('account_id', '=', 'id').on('profile', '=', profile))
                                //     .where('username', '=', username)
                                //     .selectAll()
                                //     .executeTakeFirst();
                            }

                            if (!character || !(await bcrypt.compare(password.toLowerCase(), character.password))) {
                                // invalid username or password
                                s.send(
                                    JSON.stringify({
                                        replyTo,
                                        response: 1
                                    })
                                );
                                return;
                            }

                            if (character.bannedUntil && character.bannedUntil > new Date()) {
                                // account disabled
                                s.send(
                                    JSON.stringify({
                                        replyTo,
                                        response: 5
                                    })
                                );
                                return;
                            }

                            if (nodeMembers && character.members && character.members > new Date()) {
                                if (Environment.node.autoSubscribeMembers) {
                                    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                                    character.members = expiresAt;
                                    await em.flush();
                                } else {
                                    s.send(
                                        JSON.stringify({
                                            replyTo,
                                            response: 9
                                        })
                                    );
                                    return;
                                }
                            }

                            if (reconnecting && character.clogin?.loggedIn === nodeId) {
                                em.create(Session, {
                                    uuid: socket,
                                    character,
                                    profile,
                                    world: nodeId,
                                    timestamp: new Date(nodeTime),
                                    uid,
                                    ip: remoteAddress
                                });

                                await em.flush();

                                // await db
                                //     .insertInto('session')
                                //     .values({
                                //         uuid: socket,
                                //         account_id: account.id,
                                //         profile,
                                //         world: nodeId,
                                //         timestamp: toDbDate(nodeTime),
                                //         uid,
                                //         ip: remoteAddress
                                //     })
                                //     .execute();

                                if (!hasSave) {
                                    const save = await fsp.readFile(`data/players/${profile}/${username}.sav`);
                                    if (!save || !PlayerLoading.verify(new Packet(save))) {
                                        // Extreme safety check for savefile existing but having bad data on read:
                                        console.error('on reconnect, account_id %s had invalid save data on disk', character.id);
                                        this.rejectLoginForSafety(s, replyTo);
                                    }
                                    s.send(
                                        JSON.stringify({
                                            replyTo,
                                            response: 2,
                                            account_id: character.id,
                                            staffmodlevel: character.staffmodlevel,
                                            muted_until: character.mutedUntil,
                                            save: save.toString('base64'),
                                            members: character.members && character.members > new Date(),
                                            messageCount: 0
                                        })
                                    );
                                } else {
                                    s.send(
                                        JSON.stringify({
                                            replyTo,
                                            response: 2,
                                            account_id: character.id,
                                            staffmodlevel: character.staffmodlevel,
                                            muted_until: character.mutedUntil,
                                            members: character.members && character.members > new Date(),
                                            messageCount: 0
                                        })
                                    );
                                }
                                return;
                            } else if (character.clogin !== undefined && character.clogin !== null && character.clogin.loggedIn !== 0) {
                                // already logged in elsewhere
                                s.send(
                                    JSON.stringify({
                                        replyTo,
                                        response: 3
                                    })
                                );
                                return;
                            } else if (character.staffmodlevel < 2 && character.clogin && character.clogin.loggedOut !== 0 && character.clogin.loggedOut !== nodeId && character.clogin.logoutTime && character.clogin.logoutTime !== null) {
                                const remaining = character.clogin!.logoutTime.getTime() - new Date(Date.now() - Environment.node.hopTime).getTime();
                                if (remaining > 0) {
                                    // rate limited (hop timer)
                                    s.send(
                                        JSON.stringify({
                                            replyTo,
                                            response: 10,
                                            remaining
                                        })
                                    );
                                    return;
                                }
                            }

                            em.create(Session, {
                                uuid: socket,
                                character,
                                profile,
                                world: nodeId,
                                timestamp: new Date(nodeTime),
                                uid,
                                ip: remoteAddress
                            });

                            await em.flush();

                            // await db
                            //     .insertInto('session')
                            //     .values({
                            //         uuid: socket,
                            //         account_id: account.id,
                            //         profile,
                            //         world: nodeId,
                            //         timestamp: toDbDate(nodeTime),
                            //         uid,
                            //         ip: remoteAddress
                            //     })
                            //     .execute();

                            if (!fs.existsSync(`data/players/${profile}/${username}.sav`)) {
                                // not an error - never logged in before
                                // ^ Only not an error if the user has never logged in before:
                                if (character.clogin && character.clogin.logoutTime !== null) {
                                    console.error('on login, account_id %s had no save data on disk!', character.id);
                                    this.rejectLoginForSafety(s, replyTo);
                                    return;
                                } else {
                                    s.send(
                                        JSON.stringify({
                                            replyTo,
                                            response: 4,
                                            account_id: character.id,
                                            staffmodlevel: character.staffmodlevel,
                                            muted_until: character.mutedUntil,
                                            messageCount: 0
                                        })
                                    );
                                }
                            } else {
                                const save = await fsp.readFile(`data/players/${profile}/${username}.sav`);
                                // Extreme safety check for savefile existing but having bad data on read:
                                if (!save || !PlayerLoading.verify(new Packet(save))) {
                                    console.error('on login, account_id %s had invalid save data on disk!', character.id);
                                    this.rejectLoginForSafety(s, replyTo);
                                    return;
                                }
                                s.send(
                                    JSON.stringify({
                                        replyTo,
                                        response: 0,
                                        account_id: character.id,
                                        staffmodlevel: character.staffmodlevel,
                                        save: save.toString('base64'),
                                        muted_until: character.mutedUntil,
                                        members: character.members && character.members > new Date(),
                                        messageCount: 0
                                    })
                                );
                            }

                            // Login is valid - update account table
                            if (character.clogin) {
                                await em.nativeUpdate(
                                    CharacterLogin,
                                    {
                                        character,
                                        profile
                                    },
                                    {
                                        loggedIn: nodeId,
                                        loginTime: new Date()
                                    }
                                );

                                // await db
                                //     .updateTable('account_login')
                                //     .set({
                                //         logged_in: nodeId,
                                //         login_time: toDbDate(new Date())
                                //     })
                                //     .where('account_id', '=', account.id)
                                //     .where('profile', '=', profile)
                                //     .executeTakeFirst();
                            } else {
                                em.create(CharacterLogin, {
                                    character,
                                    profile,
                                    loggedIn: nodeId,
                                    loginTime: new Date(),
                                    loggedOut: 0
                                });

                                await em.flush();
                                // await db
                                //     .insertInto('account_login')
                                //     .values({
                                //         account_id: account.id,
                                //         profile: profile,
                                //         logged_in: nodeId,
                                //         login_time: toDbDate(new Date())
                                //     })
                                //     .executeTakeFirst();
                            }
                        } finally {
                            this.loginRequests.delete(safeName);
                        }
                    } else if (type === 'player_logout') {
                        const { replyTo, username, save } = msg;

                        const raw = Buffer.from(save, 'base64');
                        if (PlayerLoading.verify(new Packet(raw)) && !(await this.wouldResetSaveFile(raw, profile, username))) {
                            if (!fs.existsSync(`data/players/${profile}`)) {
                                await fsp.mkdir(`data/players/${profile}`, { recursive: true });
                            }

                            await fsp.writeFile(`data/players/${profile}/${username}.sav`, raw);
                        } else {
                            console.error(username, 'Invalid save file');
                        }

                        const em = dbService.fork();

                        const character = await em.findOne(
                            Character,
                            {
                                username
                            },
                            {
                                populate: ['clogin'],
                                populateWhere: {
                                    clogin: { profile }
                                }
                            }
                        );

                        // const account = await db
                        //     .selectFrom('account')
                        //     .leftJoin('account_login', join => join.onRef('account_id', '=', 'id').on('profile', '=', profile))
                        //     .where('username', '=', username)
                        //     .selectAll()
                        //     .executeTakeFirst();

                        if (character?.clogin) {
                            await em.nativeUpdate(
                                CharacterLogin,
                                {
                                    character,
                                    profile
                                },
                                {
                                    loggedIn: 0,
                                    loginTime: null,
                                    loggedOut: nodeId,
                                    logoutTime: new Date()
                                }
                            );
                            // await db
                            //     .updateTable('account_login')
                            //     .set({
                            //         logged_in: 0,
                            //         login_time: null,
                            //         logged_out: nodeId,
                            //         logout_time: toDbDate(new Date())
                            //     })
                            //     .where('account_id', '=', account.id)
                            //     .where('profile', '=', profile)
                            //     .executeTakeFirst();
                        }

                        s.send(
                            JSON.stringify({
                                replyTo,
                                response: 0
                            })
                        );

                        await updateHiscores(character, PlayerLoading.load(username, new Packet(raw), null), profile);
                    } else if (type === 'player_autosave') {
                        const { username, save } = msg;

                        const raw = Buffer.from(save, 'base64');
                        if (PlayerLoading.verify(new Packet(raw)) && !(await this.wouldResetSaveFile(raw, profile, username))) {
                            if (!fs.existsSync(`data/players/${profile}`)) {
                                await fsp.mkdir(`data/players/${profile}`, { recursive: true });
                            }

                            await fsp.writeFile(`data/players/${profile}/${username}.sav`, raw);
                        } else {
                            console.error(username, 'Invalid save file');
                        }
                    } else if (type === 'player_force_logout') {
                        const { username } = msg;

                        const em = dbService.fork();

                        const character = await em.findOne(
                            Character,
                            {
                                username
                            },
                            {
                                populate: ['clogin'],
                                populateWhere: {
                                    clogin: { profile }
                                }
                            }
                        );

                        // const account = await db
                        //     .selectFrom('account')
                        //     .leftJoin('account_login', join => join.onRef('account_id', '=', 'id').on('profile', '=', profile))
                        //     .where('username', '=', username)
                        //     .selectAll()
                        //     .executeTakeFirst();

                        if (character?.clogin) {
                            await em.nativeUpdate(
                                CharacterLogin,
                                {
                                    character,
                                    profile
                                },
                                {
                                    loggedIn: 0,
                                    loginTime: null
                                }
                            );
                            // await db
                            //     .updateTable('account_login')
                            //     .set({
                            //         logged_in: 0,
                            //         login_time: null
                            //     })
                            //     .where('account_id', '=', account.id)
                            //     .where('profile', '=', profile)
                            //     .executeTakeFirst();
                        }
                    } else if (type === 'player_ban') {
                        const { _staff, username, until } = msg;

                        // todo: audit log

                        const em = dbService.fork();

                        await em.nativeUpdate(
                            Character,
                            {
                                username
                            },
                            {
                                bannedUntil: new Date(until)
                            }
                        );

                        // await db
                        //     .updateTable('account')
                        //     .set({
                        //         banned_until: toDbDate(until)
                        //     })
                        //     .where('username', '=', username)
                        //     .executeTakeFirst();
                    } else if (type === 'player_mute') {
                        const { _staff, username, until } = msg;

                        // todo: audit log

                        const em = dbService.fork();

                        await em.nativeUpdate(
                            Character,
                            {
                                username
                            },
                            {
                                mutedUntil: new Date(until)
                            }
                        );

                        // await db
                        //     .updateTable('account')
                        //     .set({
                        //         muted_until: toDbDate(until)
                        //     })
                        //     .where('username', '=', username)
                        //     .executeTakeFirst();
                    }
                } catch (err) {
                    console.error(err);
                }
            });

            s.on('close', () => {});
            s.on('error', () => {});
        });
    }

    async start() {
        await dbService.init();
    }
}
