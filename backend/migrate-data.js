import "dotenv/config";
import mysql from "mysql2/promise";
import fs from "fs";

// Local MySQL configuration (existing .env variables)
const localConfig = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
};

// TiDB Cloud configuration (separate .env variables)
const cloudConfig = {
    host: process.env.TIDB_HOST,
    port: Number(process.env.TIDB_PORT || 4000),
    user: process.env.TIDB_USER,
    password: process.env.TIDB_PASSWORD,
    database: process.env.TIDB_DATABASE,
    ssl: {
        ca: fs.readFileSync(process.env.TIDB_SSL_CA, "utf8"),
    },
};

async function migrateData() {
    let localDB;
    let cloudDB;

    try {
        // Validate required configuration
        const requiredVariables = [
            "DB_HOST",
            "DB_USER",
            "DB_DATABASE",
            "TIDB_HOST",
            "TIDB_USER",
            "TIDB_PASSWORD",
            "TIDB_DATABASE",
            "TIDB_SSL_CA",
        ];

        const missing = requiredVariables.filter((key) => !process.env[key]);

        if (missing.length > 0) {
            throw new Error(
                `Missing environment variables: ${missing.join(", ")}`,
            );
        }

        console.log("Connecting to local MySQL...");
        localDB = await mysql.createConnection(localConfig);

        console.log("Connecting to TiDB Cloud...");
        cloudDB = await mysql.createConnection(cloudConfig);

        // Read all local conversations
        const [messages] = await localDB.query(`
      SELECT
        id,
        visitor_id,
        role,
        content,
        token_count,
        created_at
      FROM conversations
      ORDER BY id ASC
    `);

        console.log(`Found ${messages.length} local messages.`);

        // Check destination table
        const [existing] = await cloudDB.query(
            "SELECT COUNT(*) AS total FROM conversations",
        );

        if (Number(existing[0].total) > 0) {
            throw new Error(
                "TiDB conversations table is not empty. Migration stopped to prevent duplicates.",
            );
        }

        if (messages.length === 0) {
            console.log("No messages to migrate.");
            return;
        }

        // Insert messages while preserving original IDs and timestamps
        await cloudDB.beginTransaction();

        try {
            for (const message of messages) {
                await cloudDB.execute(
                    `INSERT INTO conversations (
            id,
            visitor_id,
            role,
            content,
            token_count,
            created_at
          ) VALUES (?, ?, ?, ?, ?, ?)`,
                    [
                        message.id,
                        message.visitor_id,
                        message.role,
                        message.content,
                        message.token_count,
                        message.created_at,
                    ],
                );
            }

            await cloudDB.commit();
        } catch (error) {
            await cloudDB.rollback();
            throw error;
        }

        // Verify migration
        const [result] = await cloudDB.query(
            "SELECT COUNT(*) AS total FROM conversations",
        );

        const cloudCount = Number(result[0].total);

        console.log("\nMigration results:");
        console.log(`Local messages: ${messages.length}`);
        console.log(`TiDB messages: ${cloudCount}`);

        if (messages.length === cloudCount) {
            console.log("\nMigration completed successfully!");
        } else {
            throw new Error("Message count verification failed.");
        }
    } catch (error) {
        console.error("\nMigration failed:", error.message);
    } finally {
        if (localDB) await localDB.end();
        if (cloudDB) await cloudDB.end();
    }
}

migrateData();
