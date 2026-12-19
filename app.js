let products = [];
let coinsMeta = [];
let arcula = {};
let order = {};
let payment = {};
// Carga inicial usando SQL estándar vía PgRelay
async function init() {
  const resProd = await PgRelay.query('SELECT * FROM products ORDER BY id');
  const resCoins = await PgRelay.query('SELECT * FROM arcula_coins');
  products = resProd.rows.map(r => ({
    id: r.id,
    name: r.name,
    measure: r.measure,
    price: r.price_ases,
    stock: r.stock
  }));
  coinsMeta = resCoins.rows.map(c => ({
    id: c.id,
    name: c.name,
    code: c.code,
    css: c.css_class,
    qVal: c.q_val,
    asesText: c.ases_text,
    weight: c.weight
  }));
  resCoins.rows.forEach(c => {
    arcula[c.id] = c.stock;
    if (payment[c.id] === undefined) payment[c.id] = 0;
  });
  renderAll();
}
async function resetAll() {
  PgRelay.resetDatabase();
  order = {};
  payment = {};
  await init();
}
function handleSqlUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    const ok = PgRelay.importFromSqlText(e.target.result);
    if (ok) {
      order = {};
      payment = {};
      await init();
    } else {
      alert('El archivo dt.sql no contiene registros válidos.');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}
function addToOrder(prodId) {
  const prod = products.find(p => p.id === prodId);
  const currentInOrder = order[prodId] || 0;
  if (prod && prod.stock > currentInOrder) {
    order[prodId] = currentInOrder + 1;
    renderAll();
  }
}
function removeFromOrder(prodId) {
  if (order[prodId] > 1) {
    order[prodId]--;
  } else {
    delete order[prodId];
  }
  renderAll();
}
async function adjustProductStock(e, prodId, delta) {
  e.stopPropagation();
  const prod = products.find(p => p.id === prodId);
  if (!prod) return;
  const newStock = Math.max(0, prod.stock + delta);
  prod.stock = newStock;
  await PgRelay.query('UPDATE products SET stock = $1 WHERE id = $2', [newStock, prodId]);
  if ((order[prodId] || 0) > newStock) {
    if (newStock === 0) delete order[prodId];
    else order[prodId] = newStock;
  }
  renderAll();
}
function clearOrder() {
  order = {};
  renderAll();
}
async function adjustArcula(coinId, delta) {
  const newStock = Math.max(0, (arcula[coinId] || 0) + delta);
  arcula[coinId] = newStock;
  await PgRelay.query('UPDATE arcula_coins SET stock = $1 WHERE id = $2', [newStock, coinId]);
  renderAll();
}
function addPaymentCoin(coinId) {
  payment[coinId] = (payment[coinId] || 0) + 1;
  renderAll();
}
function clearPayment() {
  coinsMeta.forEach(c => payment[c.id] = 0);
  renderAll();
}
function formatAses(quadrantes) {
  const ases = quadrantes / 4;
  if (Number.isInteger(ases)) return `${ases} ${ases === 1 ? 'As' : 'Ases'}`;
  return `${ases.toFixed(2).replace('.50', ' ½').replace('.25', ' ¼').replace('.75', ' ¾')} Ases`;
}
function calculateChange(changeQ) {
  let remaining = changeQ;
  const breakdown = [];
  const tempStock = {};
  coinsMeta.forEach(c => {
    tempStock[c.id] = (arcula[c.id] || 0) + (payment[c.id] || 0);
  });
  for (const coin of coinsMeta) {
    if (remaining >= coin.qVal && tempStock[coin.id] > 0) {
      const needed = Math.floor(remaining / coin.qVal);
      const used = Math.min(needed, tempStock[coin.id]);
      if (used > 0) {
        breakdown.push({ coin, count: used });
        remaining -= used * coin.qVal;
      }
    }
  }
  return { breakdown, exact: remaining === 0, missingQ: remaining };
}
async function completeTransaction() {
  const totalQ = getOrderTotalQ();
  const paidQ = getPaidTotalQ();
  if (totalQ === 0 || paidQ < totalQ) return;
  const changeQ = paidQ - totalQ;
  const changeResult = calculateChange(changeQ);
  if (!changeResult.exact) return;
  // 1. Actualizar inventario en BD SQL
  for (const id of Object.keys(order)) {
    const prod = products.find(p => p.id === Number(id));
    if (prod) {
      prod.stock -= order[id];
      await PgRelay.query('UPDATE products SET stock = $1 WHERE id = $2', [prod.stock, prod.id]);
    }
  }
  // 2. Actualizar monedas en caja (Arcula) en BD SQL
  coinsMeta.forEach(c => {
    arcula[c.id] += payment[c.id];
  });
  changeResult.breakdown.forEach(item => {
    arcula[item.coin.id] -= item.count;
  });
  for (const c of coinsMeta) {
    await PgRelay.query('UPDATE arcula_coins SET stock = $1 WHERE id = $2', [arcula[c.id], c.id]);
  }
  // 3. Registrar venta en sales_log en BD SQL
  await PgRelay.query(
    'INSERT INTO sales_log (total_ases, paid_ases, change_ases) VALUES ($1, $2, $3)',
    [totalQ / 4, paidQ / 4, changeQ / 4]
  );
  order = {};
  coinsMeta.forEach(c => payment[c.id] = 0);
  renderAll();
}
function getOrderTotalQ() {
  let totalAses = 0;
  Object.keys(order).forEach(id => {
    const prod = products.find(p => p.id === Number(id));
    if (prod) totalAses += prod.price * order[id];
  });
  return totalAses * 4;
}
function getPaidTotalQ() {
  let totalQ = 0;
  coinsMeta.forEach(c => {
    totalQ += (payment[c.id] || 0) * c.qVal;
  });
  return totalQ;
}
function renderAll() {
  // 1. Productos
  const prodGrid = document.getElementById('products-grid');
  prodGrid.innerHTML = '';
  products.forEach(p => {
    const inCart = order[p.id] || 0;
    const available = p.stock - inCart;
    const card = document.createElement('div');
    card.className = `product-card ${available <= 0 ? 'out-of-stock' : ''}`;
    card.onclick = () => addToOrder(p.id);
    card.innerHTML = `
      <div class="prod-header">
        <span class="prod-name">${p.name}</span>
        <span class="prod-price">${p.price} ${p.price === 1 ? 'As' : 'Ases'}</span>
      </div>
      <div class="prod-measure">${p.measure}</div>
      <div class="prod-footer">
        <span>Disp: <strong>${available}</strong> ${inCart > 0 ? `(${inCart})` : ''}</span>
        <div class="stock-controls">
          <button class="btn-mini" title="Restar inventario" onclick="adjustProductStock(event, ${p.id}, -1)">-</button>
          <button class="btn-mini" title="Sumar inventario" onclick="adjustProductStock(event, ${p.id}, 1)">+</button>
        </div>
      </div>
    `;
    prodGrid.appendChild(card);
  });
  // 2. Cuenta Actual
  const orderList = document.getElementById('order-list');
  const orderKeys = Object.keys(order);
  if (orderKeys.length === 0) {
    orderList.innerHTML = `<div style="color:var(--text-muted); font-size:var(--fs-sm); text-align:center; margin:auto;">Selecciona productos del mostrador...</div>`;
  } else {
    orderList.innerHTML = '';
    orderKeys.forEach(id => {
      const prod = products.find(p => p.id === Number(id));
      const qty = order[id];
      const row = document.createElement('div');
      row.className = 'order-item';
      row.innerHTML = `
        <span><strong>${qty}x</strong> ${prod.name}</span>
        <div style="display:flex; align-items:center; gap:0.4vw;">
          <span style="color:var(--gold-coin)">${prod.price * qty} Ases</span>
          <button class="btn-mini" onclick="removeFromOrder(${prod.id})">-</button>
        </div>
      `;
      orderList.appendChild(row);
    });
  }
  const totalQ = getOrderTotalQ();
  const totalAses = totalQ / 4;
  const denariosEq = (totalAses / 16).toFixed(2);
  const silverGrams = ((totalAses / 16) * 3.75).toFixed(2);
  document.getElementById('total-ases').textContent = formatAses(totalQ);
  document.getElementById('total-equiv').textContent = `${denariosEq} Denarios | ${silverGrams} g Ag pura`;
  // 3. Arcula
  const arculaGrid = document.getElementById('arcula-grid');
  arculaGrid.innerHTML = '';
  let arculaTotalQ = 0;
  coinsMeta.forEach(c => {
    arculaTotalQ += (arcula[c.id] || 0) * c.qVal;
    const row = document.createElement('div');
    row.className = 'coin-stock-row';
    row.innerHTML = `
      <span style="display:flex; align-items:center; gap:0.4vw;">
        <span class="coin-badge mini ${c.css}">${c.code}</span>
        <span>${c.name}</span>
      </span>
      <div class="stock-controls">
        <button class="btn-mini" onclick="adjustArcula('${c.id}', -1)">-</button>
        <strong style="min-width:1.4vw; text-align:center;">${arcula[c.id] || 0}</strong>
        <button class="btn-mini" onclick="adjustArcula('${c.id}', 1)">+</button>
      </div>
    `;
    arculaGrid.appendChild(row);
  });
  document.getElementById('arcula-total').textContent = `Total: ${formatAses(arculaTotalQ)}`;
  // 4. Botones de Pago
  const payGrid = document.getElementById('payment-grid');
  payGrid.innerHTML = '';
  coinsMeta.forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'coin-btn';
    btn.onclick = () => addPaymentCoin(c.id);
    btn.innerHTML = `
      <span class="coin-badge ${c.css}">${c.code}</span>
      <div class="coin-info">
        <span class="coin-name">${c.name}</span>
        <span class="coin-val">${c.asesText} (${c.weight})</span>
      </div>
      <span class="coin-count">${payment[c.id] || 0}</span>
    `;
    payGrid.appendChild(btn);
  });
  // 5. Vuelto
  const paidQ = getPaidTotalQ();
  document.getElementById('paid-display').textContent = `Pagado: ${formatAses(paidQ)}`;
  const changeAsesEl = document.getElementById('change-ases');
  const changeSilverEl = document.getElementById('change-silver');
  const breakdownEl = document.getElementById('change-breakdown');
  const statusMsg = document.getElementById('status-msg');
  const btnCobrar = document.getElementById('btn-cobrar');
  if (totalQ === 0 && paidQ === 0) {
    changeAsesEl.textContent = '0 Ases';
    changeSilverEl.textContent = '(0.00 g Ag eq.)';
    breakdownEl.innerHTML = `<span style="color:var(--text-muted); font-size:var(--fs-xs);">Añade productos y selecciona las monedas con las que paga el cliente.</span>`;
    statusMsg.textContent = '';
    btnCobrar.disabled = true;
    return;
  }
  if (paidQ < totalQ) {
    const faltanQ = totalQ - paidQ;
    changeAsesEl.textContent = 'Pago insuficiente';
    changeSilverEl.textContent = '';
    breakdownEl.innerHTML = `<span style="color:#e07a5f; font-size:var(--fs-sm);">Faltan <strong>${formatAses(faltanQ)}</strong> para cubrir la cuenta.</span>`;
    statusMsg.textContent = '';
    btnCobrar.disabled = true;
    return;
  }
  const changeQ = paidQ - totalQ;
  const changeSilver = (((changeQ / 4) / 16) * 3.75).toFixed(2);
  changeAsesEl.textContent = formatAses(changeQ);
  changeSilverEl.textContent = `(${changeSilver} g Ag eq.)`;
  if (changeQ === 0) {
    breakdownEl.innerHTML = `<span style="color:var(--ok-green); font-size:var(--fs-sm); font-weight:bold;">✓ Pago exacto. No requiere vuelto.</span>`;
    statusMsg.textContent = '';
    btnCobrar.disabled = totalQ === 0;
    return;
  }
  const result = calculateChange(changeQ);
  breakdownEl.innerHTML = '';
  result.breakdown.forEach(item => {
    const pill = document.createElement('div');
    pill.className = 'change-pill';
    pill.innerHTML = `<span class="coin-badge mini ${item.coin.css}">${item.coin.code}</span> <strong>${item.count}x</strong> ${item.coin.name}`;
    breakdownEl.appendChild(pill);
  });
  if (!result.exact) {
    statusMsg.style.color = '#e07a5f';
    statusMsg.textContent = `⚠ Sin cambio suficiente en caja (faltan ${formatAses(result.missingQ)}). Añade monedas en Arcula.`;
    btnCobrar.disabled = true;
  } else {
    statusMsg.style.color = 'var(--ok-green)';
    statusMsg.textContent = totalQ > 0 ? '✓ Cambio disponible en caja listo para entregar.' : 'Modo conversor: selecciona productos para cobrar.';
    btnCobrar.disabled = totalQ === 0;
  }
}
init();
