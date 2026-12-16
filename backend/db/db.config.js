import mysql from "mysql2/promise";

const isProduction = process.env.NODE_ENV === "production";

const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,

    ...(isProduction && {
        ssl: {
            minVersion: "TLSv1.2",
        },
    }),

    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
});

export default db;
