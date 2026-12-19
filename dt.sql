-- Esquema de Base de Datos PostgreSQL - Thermopolium Augusti
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    measure VARCHAR(80) NOT NULL,
    price_ases INTEGER NOT NULL,
    stock INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS arcula_coins (
    id VARCHAR(20) PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    code VARCHAR(5) NOT NULL,
    css_class VARCHAR(20) NOT NULL,
    q_val INTEGER NOT NULL,
    ases_text VARCHAR(30) NOT NULL,
    weight VARCHAR(30) NOT NULL,
    stock INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sales_log (
    id SERIAL PRIMARY KEY,
    total_ases NUMERIC(10, 2) NOT NULL,
    paid_ases NUMERIC(10, 2) NOT NULL,
    change_ases NUMERIC(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- Datos iniciales (Seed)
INSERT INTO products (id, name, measure, price_ases, stock) VALUES
(1, 'Vinum (Vino Común)', '1 Sextarius (547 ml)', 1, 60),
(2, 'Vinum Conditum (Especiado)', '1 Sextarius (547 ml)', 2, 35),
(3, 'Vinum Falernum (Añejo)', '1 Sextarius (547 ml)', 4, 12),
(4, 'Panis Quadratus (Hogaza)', '1.5 Libras (~490 g)', 1, 40),
(5, 'Puls / Guiso Caliente', '1 Catillus (Cuenco)', 2, 25),
(6, 'Lucanica (Salchicha)', '1 Porción (~150 g)', 1, 30),
(7, 'Caseus (Queso Curado)', '1 Porción (~100 g)', 1, 25),
(8, 'Hospitium (Cama / Noche)', '1 Jornada en Caupona', 2, 8);
INSERT INTO arcula_coins (id, name, code, css_class, q_val, ases_text, weight, stock) VALUES
('aureus', 'Áureo', 'AU', 'c-au', 1600, '400 Ases', '7.9g Oro', 2),
('denarius', 'Denario', 'AG', 'c-ag', 64, '16 Ases', '3.85g Plata', 18),
('quinarius', 'Quinario Ag', 'AG', 'c-ag', 32, '8 Ases', '1.92g Plata', 10),
('sestertius', 'Sestercio', 'OR', 'c-or', 16, '4 Ases', '26g Latón', 35),
('dupondius', 'Dupondio', 'OR', 'c-or', 8, '2 Ases', '13g Latón', 40),
('as', 'As', 'CU', 'c-cu', 4, '1 As', '11g Cobre', 80),
('semis', 'Semis', 'CU', 'c-cu', 2, '½ As', '5.5g Cobre', 20),
('quadrans', 'Cuadrante', 'CU', 'c-cu', 1, '¼ As', '3g Cobre', 24);
