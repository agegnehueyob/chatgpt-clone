import mysql from "mysql2/promise";
import fs from "fs";

const isProduction = process.env.NODE_ENV === "production";

const db = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,

    ...(isProduction && {
        ssl: {
            ca: fs.readFileSync(process.env.DB_SSL_CA, "utf8"),
        },
    }),

    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
});

export default db;
