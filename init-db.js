const { Client } = require('pg');
require('dotenv').config();

async function initDatabase() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '12345',
    database: process.env.DB_NAME || 'postgres'
  });

  try {
    await client.connect();
    console.log('Подключение к PostgreSQL успешно');

    // Создаем базу данных если не существует
    const dbName = process.env.DB_NAME || 'shopping_list_db';
    
    // Проверяем существование базы данных
    const dbCheck = await client.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`, 
      [dbName]
    );
    
    if (dbCheck.rows.length === 0) {
      await client.query(`CREATE DATABASE ${dbName}`);
      console.log(`База данных ${dbName} создана`);
    } else {
      console.log(`База данных ${dbName} уже существует`);
    }
    
    // Подключаемся к созданной базе данных
    await client.end();
    
    const dbClient = new Client({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: dbName
    });
    
    await dbClient.connect();
    
    // Создаем таблицу товаров
    await dbClient.query(`
      CREATE TABLE IF NOT EXISTS items (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        status VARCHAR(50) NOT NULL CHECK (status IN ('planned', 'purchased', 'unavailable')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    console.log('Таблица items создана/проверена');
    
    // Добавляем начальные данные
    const checkData = await dbClient.query('SELECT COUNT(*) FROM items');
    if (parseInt(checkData.rows[0].count) === 0) {
      await dbClient.query(`
        INSERT INTO items (name, status) VALUES 
        ('Молоко', 'planned'),
        ('Хлеб', 'planned'),
        ('Яйца', 'planned'),
        ('Кофе', 'purchased'),
        ('Авокадо', 'unavailable')
      `);
      console.log('Добавлены начальные данные');
    }
    
    // Создаем индекс для оптимизации
    await dbClient.query('CREATE INDEX IF NOT EXISTS idx_items_status ON items(status)');
    
    await dbClient.end();
    console.log('Инициализация базы данных завершена успешно!');
    
  } catch (error) {
    console.error('Ошибка при инициализации базы данных:', error);
    process.exit(1);
  }
}

initDatabase();