import mysql from "mysql2/promise";

const useTiDB = process.env.DATABASE_PROVIDER === "tidb";

export const databaseConfig = {
    host: useTiDB ? process.env.TIDB_HOST : process.env.DB_HOST || "localhost",

    port:
        Number(useTiDB ? process.env.TIDB_PORT : process.env.DB_PORT) ||
        (useTiDB ? 4000 : 3306),

    user: useTiDB ? process.env.TIDB_USER : process.env.DB_USER,

    password: useTiDB ? process.env.TIDB_PASSWORD : process.env.DB_PASSWORD,

    database: useTiDB ? process.env.TIDB_DATABASE : process.env.DB_DATABASE,

    // TiDB Cloud Starter requires TLS.
    ...(useTiDB && {
        ssl: {
            minVersion: "TLSv1.2",
        },
    }),
};

const db = mysql.createPool({
    ...databaseConfig,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
});

export default db;
