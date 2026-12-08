import { Options } from '@mikro-orm/core';
import { AbstractSqlDriver } from '@mikro-orm/mysql';
import { MySqlDriver } from '@mikro-orm/mysql';
import { SqliteDriver } from '@mikro-orm/sqlite';
import Environment from '#/util/Environment.js';

const sqlite: boolean = Environment.db.backend === 'sqlite';

export const config: Partial<Options<AbstractSqlDriver>> = {
    driver: sqlite ? SqliteDriver : MySqlDriver,
    dbName: sqlite ? 'db.sqlite' : Environment.db.name,
    host: sqlite ? undefined : Environment.db.host,
    port: sqlite ? undefined : Environment.db.port,
    user: sqlite ? undefined : Environment.db.user,
    password: sqlite ? undefined : Environment.db.pass,
    entities: ['src/db/schema/entities'],
    entitiesTs: ['src/db/schema/entities'],
    debug: Environment.db.verbose || false,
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

export default config;
