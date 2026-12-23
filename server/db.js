import 'dotenv/config';
import mysql from 'mysql2/promise';
export const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '', database: process.env.DB_NAME || 'smartfix',
  waitForConnections: true, connectionLimit: 10,
});
