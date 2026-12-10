import { Options } from '@mikro-orm/core';
import { AbstractSqlDriver } from '@mikro-orm/sql';
import { SqliteDriver } from '@mikro-orm/sqlite';
import { MySqlDriver } from '@mikro-orm/mysql';
import { Migrator } from '@mikro-orm/migrations';
import Environment from '#/util/Environment.js';

export interface DbConfigInput {
    backend: string;
    name?: string;
    host?: string;
    port?: number;
    user?: string;
    pass?: string;
    verbose?: boolean;
}

export function createMikroOrmConfig(db: DbConfigInput = Environment.db): Partial<Options<AbstractSqlDriver>> {
    const sqlite = db.backend === 'sqlite';

    return {
        driver: sqlite ? SqliteDriver : MySqlDriver,
        dbName: sqlite ? 'db.sqlite' : db.name,
        host: sqlite ? undefined : db.host,
        port: sqlite ? undefined : db.port,
        user: sqlite ? undefined : db.user,
        password: sqlite ? undefined : db.pass,
        entities: ['src/db/schema/entities'],
        entitiesTs: ['src/db/schema/entities'],
        debug: db.verbose || false,
        extensions: [Migrator],
        migrations: {
            path: `src/db/schema/migrations/${sqlite ? 'sqlite' : 'mysql'}`,
            pathTs: `src/db/schema/migrations/${sqlite ? 'sqlite' : 'mysql'}`,
            tableName: 'mikro_orm_migrations',
            snapshotName: 'snapshot',
            transactional: true
        },
        schemaGenerator: {
            disableForeignKeys: true,
            createForeignKeyConstraints: true
        },
        timezone: 'Z'
    };
}

export const config = createMikroOrmConfig({
    ...Environment.db,
    backend: process.env.DB_BACKEND ?? Environment.db.backend,
    name: process.env.DB_NAME ?? Environment.db.name,
    host: process.env.DB_HOST ?? Environment.db.host,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : Environment.db.port,
    user: process.env.DB_USER ?? Environment.db.user,
    pass: process.env.DB_PASS ?? Environment.db.pass
});

export default config;
