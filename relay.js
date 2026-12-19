const PgRelay = (() => {
  const STORAGE_KEY = 'thermopolium_pg_mock_v1';
  // Estado por defecto (espejo de dt.sql)
  const DEFAULT_DB = {
    products: [
      { id: 1, name: "Vinum (Vino Común)", measure: "1 Sextarius (547 ml)", price_ases: 1, stock: 60 },
      { id: 2, name: "Vinum Conditum (Especiado)", measure: "1 Sextarius (547 ml)", price_ases: 2, stock: 35 },
      { id: 3, name: "Vinum Falernum (Añejo)", measure: "1 Sextarius (547 ml)", price_ases: 4, stock: 12 },
      { id: 4, name: "Panis Quadratus (Hogaza)", measure: "1.5 Libras (~490 g)", price_ases: 1, stock: 40 },
      { id: 5, name: "Puls / Guiso Caliente", measure: "1 Catillus (Cuenco)", price_ases: 2, stock: 25 },
      { id: 6, name: "Lucanica (Salchicha)", measure: "1 Porción (~150 g)", price_ases: 1, stock: 30 },
      { id: 7, name: "Caseus (Queso Curado)", measure: "1 Porción (~100 g)", price_ases: 1, stock: 25 },
      { id: 8, name: "Hospitium (Cama / Noche)", measure: "1 Jornada en Caupona", price_ases: 2, stock: 8 }
    ],
    arcula_coins: [
      { id: 'aureus', name: 'Áureo', code: 'AU', css_class: 'c-au', q_val: 1600, ases_text: '400 Ases', weight: '7.9g Oro', stock: 2 },
      { id: 'denarius', name: 'Denario', code: 'AG', css_class: 'c-ag', q_val: 64, ases_text: '16 Ases', weight: '3.85g Plata', stock: 18 },
      { id: 'quinarius', name: 'Quinario Ag', code: 'AG', css_class: 'c-ag', q_val: 32, ases_text: '8 Ases', weight: '1.92g Plata', stock: 10 },
      { id: 'sestertius', name: 'Sestercio', code: 'OR', css_class: 'c-or', q_val: 16, ases_text: '4 Ases', weight: '26g Latón', stock: 35 },
      { id: 'dupondius', name: 'Dupondio', code: 'OR', css_class: 'c-or', q_val: 8, ases_text: '2 Ases', weight: '13g Latón', stock: 40 },
      { id: 'as', name: 'As', code: 'CU', css_class: 'c-cu', q_val: 4, ases_text: '1 As', weight: '11g Cobre', stock: 80 },
      { id: 'semis', name: 'Semis', code: 'CU', css_class: 'c-cu', q_val: 2, ases_text: '½ As', weight: '5.5g Cobre', stock: 20 },
      { id: 'quadrans', name: 'Cuadrante', code: 'CU', css_class: 'c-cu', q_val: 1, ases_text: '¼ As', weight: '3g Cobre', stock: 24 }
    ],
    sales_log: []
  };
  let db = loadFromStorage();
  function loadFromStorage() {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(DEFAULT_DB));
  }
  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }
  // Intérprete SQL estándar PostgreSQL
  async function query(sql, params = []) {
    const cleanSql = sql.trim().replace(/\s+/g, ' ');
    console.log(`[PgRelay SQL] ${cleanSql}`, params.length ? params : '');
    // 1. SELECT * FROM tabla
    const selectMatch = cleanSql.match(/^SELECT \* FROM (\w+)(?: ORDER BY (\w+))?;?$/i);
    if (selectMatch) {
      const table = selectMatch[1];
      const orderBy = selectMatch[2];
      let rows = [...(db[table] || [])];
      if (orderBy) rows.sort((a, b) => (a[orderBy] > b[orderBy] ? 1 : -1));
      return { rows, rowCount: rows.length };
    }
    // 2. UPDATE tabla SET col = $1 WHERE id = $2
    const updateMatch = cleanSql.match(/^UPDATE (\w+) SET (\w+) = \$1 WHERE id = \$2;?$/i);
    if (updateMatch) {
      const [, table, col] = updateMatch;
      const [newVal, targetId] = params;
      const row = (db[table] || []).find(r => String(r.id) === String(targetId));
      if (row) {
        row[col] = newVal;
        persist();
        return { rows: [row], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }
    // 3. INSERT INTO sales_log (...) VALUES ($1, $2, $3)
    if (/^INSERT INTO sales_log/i.test(cleanSql)) {
      const [total_ases, paid_ases, change_ases] = params;
      const newEntry = {
        id: db.sales_log.length + 1,
        total_ases,
        paid_ases,
        change_ases,
        created_at: new Date().toISOString()
      };
      db.sales_log.push(newEntry);
      persist();
      return { rows: [newEntry], rowCount: 1 };
    }
    throw new Error(`PgRelay: Sentencia SQL no soportada aún -> ${cleanSql}`);
  }
  // Genera un archivo dt.sql real listo para importar en PostgreSQL
  function exportToSqlFile() {
    const lines = [
      `-- Dump generado por Thermopolium Augusti (${new Date().toLocaleString()})`,
      `BEGIN;`,
      `TRUNCATE TABLE products, arcula_coins, sales_log RESTART IDENTITY;`,
      ``
    ];
    db.products.forEach(p => {
      const safeName = p.name.replace(/'/g, "''");
      const safeMeasure = p.measure.replace(/'/g, "''");
      lines.push(`INSERT INTO products (id, name, measure, price_ases, stock) VALUES (${p.id}, '${safeName}', '${safeMeasure}', ${p.price_ases}, ${p.stock});`);
    });
    lines.push(``);
    db.arcula_coins.forEach(c => {
      lines.push(`INSERT INTO arcula_coins (id, name, code, css_class, q_val, ases_text, weight, stock) VALUES ('${c.id}', '${c.name}', '${c.code}', '${c.css_class}', ${c.q_val}, '${c.ases_text}', '${c.weight}', ${c.stock});`);
    });
    if (db.sales_log.length > 0) {
      lines.push(``);
      db.sales_log.forEach(s => {
        lines.push(`INSERT INTO sales_log (id, total_ases, paid_ases, change_ases, created_at) VALUES (${s.id}, ${s.total_ases}, ${s.paid_ases}, ${s.change_ases}, '${s.created_at}');`);
      });
    }
    lines.push(``, `COMMIT;`);
    const blob = new Blob([lines.join('\n')], { type: 'application/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dt.sql';
    a.click();
    URL.revokeObjectURL(url);
  }
  // Lee un archivo dt.sql subido por el usuario y restaura el estado
  function importFromSqlText(sqlText) {
    const newDb = { products: [], arcula_coins: [], sales_log: [] };
    const lines = sqlText.split('\n');
    lines.forEach(line => {
      const prodMatch = line.match(/INSERT INTO products .* VALUES \((\d+),\s*'([^']*)',\s*'([^']*)',\s*(\d+),\s*(\d+)\);/i);
      if (prodMatch) {
        newDb.products.push({
          id: Number(prodMatch[1]),
          name: prodMatch[2].replace(/''/g, "'"),
          measure: prodMatch[3].replace(/''/g, "'"),
          price_ases: Number(prodMatch[4]),
          stock: Number(prodMatch[5])
        });
      }
      const coinMatch = line.match(/INSERT INTO arcula_coins .* VALUES \('([^']*)',\s*'([^']*)',\s*'([^']*)',\s*'([^']*)',\s*(\d+),\s*'([^']*)',\s*'([^']*)',\s*(\d+)\);/i);
      if (coinMatch) {
        newDb.arcula_coins.push({
          id: coinMatch[1],
          name: coinMatch[2],
          code: coinMatch[3],
          css_class: coinMatch[4],
          q_val: Number(coinMatch[5]),
          ases_text: coinMatch[6],
          weight: coinMatch[7],
          stock: Number(coinMatch[8])
        });
      }
      const saleMatch = line.match(/INSERT INTO sales_log .* VALUES \((\d+),\s*([\d.]+),\s*([\d.]+),\s*([\d.]+),\s*'([^']*)'\);/i);
      if (saleMatch) {
        newDb.sales_log.push({
          id: Number(saleMatch[1]),
          total_ases: Number(saleMatch[2]),
          paid_ases: Number(saleMatch[3]),
          change_ases: Number(saleMatch[4]),
          created_at: saleMatch[5]
        });
      }
    });
    if (newDb.products.length > 0 && newDb.arcula_coins.length > 0) {
      db = newDb;
      persist();
      return true;
    }
    return false;
  }
  function resetDatabase() {
    db = JSON.parse(JSON.stringify(DEFAULT_DB));
    persist();
  }
  return { query, exportToSqlFile, importFromSqlText, resetDatabase };
})();
