import { Options } from '@mikro-orm/core';
import { AbstractSqlDriver } from '@mikro-orm/mysql';
import { MySqlDriver } from '@mikro-orm/mysql';
import { SqliteDriver } from '@mikro-orm/sqlite';
import { MariaDbDriver } from '@mikro-orm/mariadb';
import Environment from '#/util/Environment.js';

const mySql: boolean = Environment.db.backend === 'mysql';
const mariaDB: boolean = Environment.db.backend === 'mariadb';
const sqLite: boolean = !(mariaDB || mySql);

export const config: Partial<Options<AbstractSqlDriver>> = {
    driver: mySql ? MySqlDriver : mariaDB ? MariaDbDriver : SqliteDriver,
    dbName: sqLite ? 'db.sqlite' : Environment.db.name,
    host: sqLite ? undefined : Environment.db.host,
    port: sqLite ? undefined : Environment.db.port,
    user: sqLite ? undefined : Environment.db.user,
    password: sqLite ? undefined : Environment.db.pass,
    entities: ['src/db/schema/entities'],
    entitiesTs: ['src/db/schema/entities'],
    debug: Environment.db.verbose || false,
    migrations: {
        path: `src/db/schema/migrations/${sqLite ? 'sqlite' : 'mysql'}`,
        pathTs: `src/db/schema/migrations/${sqLite ? 'sqlite' : 'mysql'}`,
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
