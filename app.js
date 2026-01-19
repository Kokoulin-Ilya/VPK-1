const express = require('express');
const path = require('path');
const { Client } = require('pg');
require('dotenv').config();

const app = express();

// Настройка движка шаблонов EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Подключение к PostgreSQL
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
  database: process.env.DB_NAME || 'shopping_list_db'
};

// Функция для подключения к БД
async function getDbClient() {
  const client = new Client(dbConfig);
  await client.connect();
  return client;
}

// Функция для чтения всех товаров
async function getAllItems() {
  const client = await getDbClient();
  try {
    const result = await client.query('SELECT * FROM items ORDER BY id');
    return result.rows;
  } finally {
    await client.end();
  }
}

// Функция для получения товаров по статусу
async function getItemsByStatus(status) {
  const client = await getDbClient();
  try {
    const result = await client.query(
      'SELECT * FROM items WHERE status = $1 ORDER BY id',
      [status]
    );
    return result.rows;
  } finally {
    await client.end();
  }
}

// Функция для добавления нового товара
async function addItem(name) {
  const client = await getDbClient();
  try {
    const result = await client.query(
      'INSERT INTO items (name, status) VALUES ($1, $2) RETURNING *',
      [name.trim(), 'planned']
    );
    return result.rows[0];
  } finally {
    await client.end();
  }
}

// Функция для изменения статуса товара
async function updateItemStatus(itemId, newStatus) {
  const client = await getDbClient();
  try {
    const result = await client.query(
      'UPDATE items SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      [newStatus, itemId]
    );
    return result.rows[0];
  } finally {
    await client.end();
  }
}

// Функция для удаления всех товаров
async function deleteAllItems() {
  const client = await getDbClient();
  try {
    await client.query('DELETE FROM items');
  } finally {
    await client.end();
  }
}

// Маршруты
app.get('/', async (req, res) => {
  try {
    const planned = await getItemsByStatus('planned');
    const purchased = await getItemsByStatus('purchased');
    const unavailable = await getItemsByStatus('unavailable');
    
    res.render('index', { 
      planned,
      purchased,
      unavailable
    });
  } catch (error) {
    console.error('Ошибка при получении данных:', error);
    res.status(500).render('error', { 
      message: 'Ошибка при загрузке данных из базы данных' 
    });
  }
});

// Добавление нового товара
app.post('/add-item', async (req, res) => {
  const { itemName } = req.body;
  
  if (itemName && itemName.trim() !== '') {
    try {
      await addItem(itemName);
    } catch (error) {
      console.error('Ошибка при добавлении товара:', error);
    }
  }
  
  res.redirect('/');
});

// Перенос товара между списками
app.post('/move-item', async (req, res) => {
  const { itemId, fromList, toList } = req.body;
  
  if (itemId && fromList && toList) {
    try {
      // Проверяем, что товар действительно в исходном списке
      const items = await getItemsByStatus(fromList);
      const itemExists = items.some(item => item.id == itemId);
      
      if (itemExists) {
        await updateItemStatus(itemId, toList);
      }
    } catch (error) {
      console.error('Ошибка при перемещении товара:', error);
    }
  }
  
  res.redirect('/');
});

// Очистка всех списков
app.post('/clear-all', async (req, res) => {
  try {
    await deleteAllItems();
  } catch (error) {
    console.error('Ошибка при очистке базы данных:', error);
  }
  
  res.redirect('/');
});

// Запуск сервера
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
  console.log(`Подключение к базе данных: ${dbConfig.database}@${dbConfig.host}:${dbConfig.port}`);
});