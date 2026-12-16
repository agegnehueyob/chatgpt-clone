import "dotenv/config";
import mysql from "mysql2/promise";
import fs from "fs";

async function createDatabase() {
    let connection;

    try {
        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT),
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: "sys",
            ssl: {
                ca: fs.readFileSync(process.env.DB_SSL_CA, "utf8"),
            },
        });

        await connection.query("CREATE DATABASE IF NOT EXISTS chatgpt_clone");

        console.log("Database chatgpt_clone created successfully!");
    } catch (error) {
        console.error("Database creation failed:", error.message);
    } finally {
        if (connection) await connection.end();
    }
}

createDatabase();
