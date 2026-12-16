import "dotenv/config";
import mysql from "mysql2/promise";
import fs from "fs";

async function createTable() {
    let connection;

    try {
        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT),
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: "chatgpt_clone",
            ssl: {
                ca: fs.readFileSync(process.env.DB_SSL_CA, "utf8"),
            },
        });

        await connection.query(`
      CREATE TABLE IF NOT EXISTS conversations (
        id BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
        visitor_id VARCHAR(128) DEFAULT NULL,
        role ENUM('user', 'assistant') NOT NULL,
        content TEXT NOT NULL,
        token_count INT(10) UNSIGNED NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_conversations_visitor_id (visitor_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

        console.log("Conversations table created successfully!");

        const [columns] = await connection.query("DESCRIBE conversations");

        console.table(columns);
    } catch (error) {
        console.error("Error:", error.message);
    } finally {
        if (connection) await connection.end();
    }
}

createTable();
