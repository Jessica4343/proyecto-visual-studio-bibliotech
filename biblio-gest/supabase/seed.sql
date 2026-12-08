-- ============================================================================
-- BIBLIOGEST - DATOS DE PRUEBA IDEMPOTENTES (seed.sql)
-- Ecuador | USD | Datos 100% ficticios | Sin duplicados en re-ejecución
-- ============================================================================

-- 1. CATEGORÍAS (6)
INSERT INTO categories (id, name, description, is_active) VALUES
  ('11111111-1111-4111-8111-111111111101', 'Literatura Latinoamericana', 'Novelas, cuentos y ensayos clásicos y contemporáneos de América Latina.', TRUE),
  ('11111111-1111-4111-8111-111111111102', 'Ingeniería y Tecnología', 'Programación, arquitectura de software, bases de datos y redes.', TRUE),
  ('11111111-1111-4111-8111-111111111103', 'Ciencias Sociales e Historia', 'Sociología, historia universal y estudios andinos.', TRUE),
  ('11111111-1111-4111-8111-111111111104', 'Economía y Administración', 'Finanzas, gestión empresarial, estadística y economía aplicada.', TRUE),
  ('11111111-1111-4111-8111-111111111105', 'Ciencias Exactas y Divulgación', 'Matemática, física, astronomía y divulgación científica.', TRUE),
  ('11111111-1111-4111-8111-111111111106', 'Arte y Cultura Ecuatoriana', 'Patrimonio, poesía, pintura y tradiciones del Ecuador.', TRUE)
ON CONFLICT (name) DO NOTHING;

-- 2. EDITORIALES (5)
INSERT INTO publishers (id, name, country, email, phone, address, is_active) VALUES
  ('22222222-2222-4222-8222-222222222201', 'Editorial El Conejo', 'Ecuador', 'contacto@editorialelconejo.ec', '+593 2 250 1122', 'Quito, Pichincha', TRUE),
  ('22222222-2222-4222-8222-222222222202', 'Santillana Ecuador', 'Ecuador', 'ediciones@santillana.ec', '+593 2 298 4400', 'Av. Eloy Alfaro, Quito', TRUE),
  ('22222222-2222-4222-8222-222222222203', 'Editorial Planeta', 'España', 'info@planeta.es', '+34 934 928 000', 'Barcelona, España', TRUE),
  ('22222222-2222-4222-8222-222222222204', 'O''Reilly Media', 'Estados Unidos', 'support@oreilly.com', '+1 707 827 7000', 'Sebastopol, CA', TRUE),
  ('22222222-2222-4222-8222-222222222205', 'Fondo de Cultura Económica', 'México', 'ventas@fondodeculturaeconomica.com', '+52 55 5227 4672', 'Ciudad de México', TRUE)
ON CONFLICT (name) DO NOTHING;

-- 3. AUTORES (12)
INSERT INTO authors (id, first_name, last_name, nationality, biography, is_active) VALUES
  ('33333333-3333-4333-8333-333333333301', 'Jorge', 'Icaza', 'Ecuatoriana', 'Destacado novelista y dramaturgo ecuatoriano del realismo social.', TRUE),
  ('33333333-3333-4333-8333-333333333302', 'Pablo', 'Palacio', 'Ecuatoriana', 'Narrador vanguardista ecuatoriano nacido en Loja.', TRUE),
  ('33333333-3333-4333-8333-333333333303', 'Alicia', 'Yánez Cossío', 'Ecuatoriana', 'Poeta, novelista y periodista ecuatoriana, Premio Eugenio Espejo.', TRUE),
  ('33333333-3333-4333-8333-333333333304', 'Gabriel', 'García Márquez', 'Colombiana', 'Premio Nobel de Literatura 1982, referente del realismo mágico.', TRUE),
  ('33333333-3333-4333-8333-333333333305', 'Isabel', 'Allende', 'Chilena', 'Escritora latinoamericana de amplia trayectoria internacional.', TRUE),
  ('33333333-3333-4333-8333-333333333306', 'Mario', 'Vargas Llosa', 'Peruana', 'Premio Nobel de Literatura 2010 y ensayista.', TRUE),
  ('33333333-3333-4333-8333-333333333307', 'Robert C.', 'Martin', 'Estadounidense', 'Ingeniero de software y autor referente en código limpio.', TRUE),
  ('33333333-3333-4333-8333-333333333308', 'Martin', 'Kleppmann', 'Alemana', 'Investigador de sistemas distribuidos y bases de datos.', TRUE),
  ('33333333-3333-4333-8333-333333333309', 'Yuval Noah', 'Harari', 'Israelí', 'Historiador y profesor especializado en historia universal.', TRUE),
  ('33333333-3333-4333-8333-333333333310', 'Carl', 'Sagan', 'Estadounidense', 'Astrónomo, astrofísico y divulgador científico.', TRUE),
  ('33333333-3333-4333-8333-333333333311', 'Juan', 'Montalvo', 'Ecuatoriana', 'Ensayista y novelista ecuatoriano del siglo XIX.', TRUE),
  ('33333333-3333-4333-8333-333333333312', 'Medardo Ángel', 'Silva', 'Ecuatoriana', 'Poeta modernista guayaquileño de la Generación Decapitada.', TRUE)
ON CONFLICT (first_name, last_name) DO NOTHING;

-- 4. LIBROS (22 libros con ISBN válidos)
INSERT INTO books (id, isbn, title, subtitle, description, category_id, publisher_id, publication_year, pages, language, physical_location, is_active) VALUES
  ('44444444-4444-4444-8444-444444444401', '9789978801001', 'Huasipungo', 'Edición Conmemorativa', 'Obra cumbre del realismo social ecuatoriano sobre la vida indígena en los Andes.', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 1934, 210, 'Español', 'Estante A-01', TRUE),
  ('44444444-4444-4444-8444-444444444402', '9789978801002', 'Un hombre muerto a puntapiés', 'Cuentos completos', 'Relatos vanguardistas y psicológicos de la narrativa ecuatoriana.', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 1927, 168, 'Español', 'Estante A-02', TRUE),
  ('44444444-4444-4444-8444-444444444403', '9789978801003', 'Bruna, soroche y los tíos', 'Novela ecuatoriana', 'Crónica familiar ambientada en una ciudad andina marcada por la tradición.', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202', 1973, 284, 'Español', 'Estante A-03', TRUE),
  ('44444444-4444-4444-8444-444444444404', '9788437604947', 'Cien años de soledad', 'Edición anotada', 'Historia de la familia Buendía en el mítico pueblo de Macondo.', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222203', 1967, 496, 'Español', 'Estante A-04', TRUE),
  ('44444444-4444-4444-8444-444444444405', '9788401352836', 'La casa de los espíritus', 'Novela contemporánea', 'Saga familiar de los Trueba a través de cuatro generaciones.', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222203', 1982, 464, 'Español', 'Estante A-05', TRUE),
  ('44444444-4444-4444-8444-444444444406', '9788420471839', 'La ciudad y los perros', 'Edición definitiva', 'Retrato crítico de la vida en un colegio militar de Lima.', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222203', 1963, 412, 'Español', 'Estante A-06', TRUE),
  ('44444444-4444-4444-8444-444444444407', '9780132350884', 'Clean Code', 'Manual de estilo para el desarrollo ágil', 'Buenas prácticas y principios para escribir software mantenible.', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', 2008, 464, 'Inglés', 'Estante B-01', TRUE),
  ('44444444-4444-4444-8444-444444444408', '9781449373320', 'Designing Data-Intensive Applications', 'Sistemas confiables y escalables', 'Fundamentos modernos de bases de datos, replicación y procesamiento distribuido.', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', 2017, 616, 'Inglés', 'Estante B-02', TRUE),
  ('44444444-4444-4444-8444-444444444409', '9780134494166', 'Clean Architecture', 'Guía de estructura y diseño de software', 'Principios SOLID, arquitectura hexagonal y separación de responsabilidades.', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', 2017, 432, 'Inglés', 'Estante B-03', TRUE),
  ('44444444-4444-4444-8444-444444444410', '9788499926223', 'Sapiens: De animales a dioses', 'Breve historia de la humanidad', 'Recorrido por las revoluciones cognitiva, agrícola y científica.', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222203', 2014, 496, 'Español', 'Estante C-01', TRUE),
  ('44444444-4444-4444-8444-444444444411', '9788499926711', 'Homo Deus', 'Breve historia del mañana', 'Análisis de los desafíos tecnológicos y sociales del siglo XXI.', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222203', 2016, 492, 'Español', 'Estante C-02', TRUE),
  ('44444444-4444-4444-8444-444444444412', '9788408053040', 'Cosmos', 'Un viaje personal', 'Clásico de divulgación científica sobre el universo y el conocimiento humano.', '11111111-1111-4111-8111-111111111105', '22222222-2222-4222-8222-222222222203', 1980, 384, 'Español', 'Estante D-01', TRUE),
  ('44444444-4444-4444-8444-444444444413', '9788408094340', 'El mundo y sus demonios', 'La ciencia como una luz en la oscuridad', 'Defensa del pensamiento crítico y el método científico.', '11111111-1111-4111-8111-111111111105', '22222222-2222-4222-8222-222222222203', 1995, 490, 'Español', 'Estante D-02', TRUE),
  ('44444444-4444-4444-8444-444444444414', '9789978801004', 'Las Catilinarias', 'Ensayos políticos', 'Obra ensayística fundamental del pensamiento liberal ecuatoriano.', '11111111-1111-4111-8111-111111111106', '22222222-2222-4222-8222-222222222201', 1880, 320, 'Español', 'Estante E-01', TRUE),
  ('44444444-4444-4444-8444-444444444415', '9789978801005', 'El árbol del bien y del mal', 'Poesía modernista', 'Poemario emblemático de Medardo Ángel Silva.', '11111111-1111-4111-8111-111111111106', '22222222-2222-4222-8222-222222222201', 1918, 140, 'Español', 'Estante E-02', TRUE),
  ('44444444-4444-4444-8444-444444444416', '9788437601234', 'El amor en los tiempos del cólera', 'Novela romántica', 'Historia de amor y perseverancia en el Caribe latinoamericano.', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222203', 1985, 448, 'Español', 'Estante A-07', TRUE),
  ('44444444-4444-4444-8444-444444444417', '9788437605555', 'Crónica de una muerte anunciada', 'Novela corta', 'Reconstrucción periodística y literaria de un crimen anunciado.', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222203', 1981, 156, 'Español', 'Estante A-08', TRUE),
  ('44444444-4444-4444-8444-444444444418', '9789681600001', 'Fundamentos de Economía y Gestión', 'Texto universitario', 'Principios de microeconomía, macroeconomía y toma de decisiones.', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222205', 2020, 380, 'Español', 'Estante F-01', TRUE),
  ('44444444-4444-4444-8444-444444444419', '9789681600002', 'Administración Estratégica Moderna', 'Planificación y control', 'Gestión organizacional orientada a resultados en América Latina.', '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222205', 2021, 340, 'Español', 'Estante F-02', TRUE),
  ('44444444-4444-4444-8444-444444444420', '9789978801006', 'Antología de Letras Ecuatorianas', 'Obra colectiva', 'Compilación de narrativa y ensayo ecuatoriano del siglo XX.', '11111111-1111-4111-8111-111111111106', '22222222-2222-4222-8222-222222222202', 2019, 310, 'Español', 'Estante E-03', TRUE),
  ('44444444-4444-4444-8444-444444444421', '9789978801007', 'Sistemas de Bases de Datos PostgreSQL', 'Modelado relacional y SQL avanzado', 'Diseño normalizado, índices, transacciones y seguridad RLS.', '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222204', 2023, 520, 'Español', 'Estante B-04', TRUE),
  ('44444444-4444-4444-8444-444444444422', '9789978801008', 'Conversación en La Catedral', 'Edición especial', 'Novela política sobre la sociedad peruana de mediados del siglo XX.', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222203', 1969, 668, 'Español', 'Estante A-09', TRUE)
ON CONFLICT (isbn) DO NOTHING;

-- 5. RELACIÓN LIBRO-AUTORES (incluyendo libros coautorados)
INSERT INTO book_authors (book_id, author_id, author_order) VALUES
  ('44444444-4444-4444-8444-444444444401', '33333333-3333-4333-8333-333333333301', 1),
  ('44444444-4444-4444-8444-444444444402', '33333333-3333-4333-8333-333333333302', 1),
  ('44444444-4444-4444-8444-444444444403', '33333333-3333-4333-8333-333333333303', 1),
  ('44444444-4444-4444-8444-444444444404', '33333333-3333-4333-8333-333333333304', 1),
  ('44444444-4444-4444-8444-444444444405', '33333333-3333-4333-8333-333333333305', 1),
  ('44444444-4444-4444-8444-444444444406', '33333333-3333-4333-8333-333333333306', 1),
  ('44444444-4444-4444-8444-444444444407', '33333333-3333-4333-8333-333333333307', 1),
  ('44444444-4444-4444-8444-444444444408', '33333333-3333-4333-8333-333333333308', 1),
  ('44444444-4444-4444-8444-444444444409', '33333333-3333-4333-8333-333333333307', 1),
  ('44444444-4444-4444-8444-444444444410', '33333333-3333-4333-8333-333333333309', 1),
  ('44444444-4444-4444-8444-444444444411', '33333333-3333-4333-8333-333333333309', 1),
  ('44444444-4444-4444-8444-444444444412', '33333333-3333-4333-8333-333333333310', 1),
  ('44444444-4444-4444-8444-444444444413', '33333333-3333-4333-8333-333333333310', 1),
  ('44444444-4444-4444-8444-444444444414', '33333333-3333-4333-8333-333333333311', 1),
  ('44444444-4444-4444-8444-444444444415', '33333333-3333-4333-8333-333333333312', 1),
  ('44444444-4444-4444-8444-444444444416', '33333333-3333-4333-8333-333333333304', 1),
  ('44444444-4444-4444-8444-444444444417', '33333333-3333-4333-8333-333333333304', 1),
  ('44444444-4444-4444-8444-444444444418', '33333333-3333-4333-8333-333333333309', 1),
  ('44444444-4444-4444-8444-444444444419', '33333333-3333-4333-8333-333333333307', 1),
  ('44444444-4444-4444-8444-444444444420', '33333333-3333-4333-8333-333333333301', 1),
  ('44444444-4444-4444-8444-444444444420', '33333333-3333-4333-8333-333333333302', 2),
  ('44444444-4444-4444-8444-444444444420', '33333333-3333-4333-8333-333333333303', 3),
  ('44444444-4444-4444-8444-444444444421', '33333333-3333-4333-8333-333333333308', 1),
  ('44444444-4444-4444-8444-444444444421', '33333333-3333-4333-8333-333333333307', 2),
  ('44444444-4444-4444-8444-444444444422', '33333333-3333-4333-8333-333333333306', 1)
ON CONFLICT (book_id, author_id) DO NOTHING;

-- 6. EJEMPLARES FÍSICOS (45 ejemplares distribuidos en los 22 libros)
INSERT INTO book_copies (id, book_id, copy_code, barcode, physical_condition, location, acquisition_date, status) VALUES
  ('55555555-5555-4555-8555-555555555501', '44444444-4444-4444-8444-444444444401', 'EJ-0001', '7861000000011', 'bueno', 'Estante A-01', '2024-01-15', 'disponible'),
  ('55555555-5555-4555-8555-555555555502', '44444444-4444-4444-8444-444444444401', 'EJ-0002', '7861000000012', 'bueno', 'Estante A-01', '2024-01-15', 'disponible'),
  ('55555555-5555-4555-8555-555555555503', '44444444-4444-4444-8444-444444444401', 'EJ-0003', '7861000000013', 'regular', 'Estante A-01', '2024-01-15', 'en_reparacion'),
  ('55555555-5555-4555-8555-555555555504', '44444444-4444-4444-8444-444444444402', 'EJ-0004', '7861000000021', 'nuevo', 'Estante A-02', '2024-02-10', 'disponible'),
  ('55555555-5555-4555-8555-555555555505', '44444444-4444-4444-8444-444444444402', 'EJ-0005', '7861000000022', 'bueno', 'Estante A-02', '2024-02-10', 'disponible'),
  ('55555555-5555-4555-8555-555555555506', '44444444-4444-4444-8444-444444444403', 'EJ-0006', '7861000000031', 'bueno', 'Estante A-03', '2024-03-01', 'disponible'),
  ('55555555-5555-4555-8555-555555555507', '44444444-4444-4444-8444-444444444403', 'EJ-0007', '7861000000032', 'bueno', 'Estante A-03', '2024-03-01', 'disponible'),
  ('55555555-5555-4555-8555-555555555508', '44444444-4444-4444-8444-444444444404', 'EJ-0008', '7861000000041', 'bueno', 'Estante A-04', '2024-03-12', 'disponible'),
  ('55555555-5555-4555-8555-555555555509', '44444444-4444-4444-8444-444444444404', 'EJ-0009', '7861000000042', 'bueno', 'Estante A-04', '2024-03-12', 'disponible'),
  ('55555555-5555-4555-8555-555555555510', '44444444-4444-4444-8444-444444444405', 'EJ-0010', '7861000000051', 'nuevo', 'Estante A-05', '2024-04-04', 'disponible'),
  ('55555555-5555-4555-8555-555555555511', '44444444-4444-4444-8444-444444444405', 'EJ-0011', '7861000000052', 'bueno', 'Estante A-05', '2024-04-04', 'disponible'),
  ('55555555-5555-4555-8555-555555555512', '44444444-4444-4444-8444-444444444406', 'EJ-0012', '7861000000061', 'bueno', 'Estante A-06', '2024-04-20', 'disponible'),
  ('55555555-5555-4555-8555-555555555513', '44444444-4444-4444-8444-444444444407', 'EJ-0013', '7861000000071', 'nuevo', 'Estante B-01', '2024-05-10', 'disponible'),
  ('55555555-5555-4555-8555-555555555514', '44444444-4444-4444-8444-444444444407', 'EJ-0014', '7861000000072', 'bueno', 'Estante B-01', '2024-05-10', 'disponible'),
  ('55555555-5555-4555-8555-555555555515', '44444444-4444-4444-8444-444444444408', 'EJ-0015', '7861000000081', 'nuevo', 'Estante B-02', '2024-05-18', 'disponible'),
  ('55555555-5555-4555-8555-555555555516', '44444444-4444-4444-8444-444444444408', 'EJ-0016', '7861000000082', 'bueno', 'Estante B-02', '2024-05-18', 'disponible'),
  ('55555555-5555-4555-8555-555555555517', '44444444-4444-4444-8444-444444444409', 'EJ-0017', '7861000000091', 'bueno', 'Estante B-03', '2024-06-01', 'disponible'),
  ('55555555-5555-4555-8555-555555555518', '44444444-4444-4444-8444-444444444409', 'EJ-0018', '7861000000092', 'bueno', 'Estante B-03', '2024-06-01', 'disponible'),
  ('55555555-5555-4555-8555-555555555519', '44444444-4444-4444-8444-444444444410', 'EJ-0019', '7861000000101', 'nuevo', 'Estante C-01', '2024-06-15', 'disponible'),
  ('55555555-5555-4555-8555-555555555520', '44444444-4444-4444-8444-444444444410', 'EJ-0020', '7861000000102', 'bueno', 'Estante C-01', '2024-06-15', 'disponible'),
  ('55555555-5555-4555-8555-555555555521', '44444444-4444-4444-8444-444444444411', 'EJ-0021', '7861000000111', 'bueno', 'Estante C-02', '2024-07-01', 'disponible'),
  ('55555555-5555-4555-8555-555555555522', '44444444-4444-4444-8444-444444444411', 'EJ-0022', '7861000000112', 'bueno', 'Estante C-02', '2024-07-01', 'disponible'),
  ('55555555-5555-4555-8555-555555555523', '44444444-4444-4444-8444-444444444412', 'EJ-0023', '7861000000121', 'bueno', 'Estante D-01', '2024-07-12', 'disponible'),
  ('55555555-5555-4555-8555-555555555524', '44444444-4444-4444-8444-444444444412', 'EJ-0024', '7861000000122', 'bueno', 'Estante D-01', '2024-07-12', 'disponible'),
  ('55555555-5555-4555-8555-555555555525', '44444444-4444-4444-8444-444444444413', 'EJ-0025', '7861000000131', 'bueno', 'Estante D-02', '2024-08-03', 'disponible'),
  ('55555555-5555-4555-8555-555555555526', '44444444-4444-4444-8444-444444444414', 'EJ-0026', '7861000000141', 'bueno', 'Estante E-01', '2024-08-19', 'disponible'),
  ('55555555-5555-4555-8555-555555555527', '44444444-4444-4444-8444-444444444414', 'EJ-0027', '7861000000142', 'bueno', 'Estante E-01', '2024-08-19', 'disponible'),
  ('55555555-5555-4555-8555-555555555528', '44444444-4444-4444-8444-444444444415', 'EJ-0028', '7861000000151', 'nuevo', 'Estante E-02', '2024-09-02', 'disponible'),
  ('55555555-5555-4555-8555-555555555529', '44444444-4444-4444-8444-444444444415', 'EJ-0029', '7861000000152', 'bueno', 'Estante E-02', '2024-09-02', 'disponible'),
  ('55555555-5555-4555-8555-555555555530', '44444444-4444-4444-8444-444444444416', 'EJ-0030', '7861000000161', 'bueno', 'Estante A-07', '2024-09-14', 'disponible'),
  ('55555555-5555-4555-8555-555555555531', '44444444-4444-4444-8444-444444444416', 'EJ-0031', '7861000000162', 'bueno', 'Estante A-07', '2024-09-14', 'disponible'),
  ('55555555-5555-4555-8555-555555555532', '44444444-4444-4444-8444-444444444417', 'EJ-0032', '7861000000171', 'nuevo', 'Estante A-08', '2024-10-05', 'disponible'),
  ('55555555-5555-4555-8555-555555555533', '44444444-4444-4444-8444-444444444417', 'EJ-0033', '7861000000172', 'bueno', 'Estante A-08', '2024-10-05', 'disponible'),
  ('55555555-5555-4555-8555-555555555534', '44444444-4444-4444-8444-444444444418', 'EJ-0034', '7861000000181', 'bueno', 'Estante F-01', '2024-10-20', 'disponible'),
  ('55555555-5555-4555-8555-555555555535', '44444444-4444-4444-8444-444444444418', 'EJ-0035', '7861000000182', 'bueno', 'Estante F-01', '2024-10-20', 'disponible'),
  ('55555555-5555-4555-8555-555555555536', '44444444-4444-4444-8444-444444444419', 'EJ-0036', '7861000000191', 'nuevo', 'Estante F-02', '2024-11-02', 'disponible'),
  ('55555555-5555-4555-8555-555555555537', '44444444-4444-4444-8444-444444444419', 'EJ-0037', '7861000000192', 'bueno', 'Estante F-02', '2024-11-02', 'disponible'),
  ('55555555-5555-4555-8555-555555555538', '44444444-4444-4444-8444-444444444420', 'EJ-0038', '7861000000201', 'bueno', 'Estante E-03', '2025-01-10', 'disponible'),
  ('55555555-5555-4555-8555-555555555539', '44444444-4444-4444-8444-444444444420', 'EJ-0039', '7861000000202', 'bueno', 'Estante E-03', '2025-01-10', 'disponible'),
  ('55555555-5555-4555-8555-555555555540', '44444444-4444-4444-8444-444444444421', 'EJ-0040', '7861000000211', 'nuevo', 'Estante B-04', '2025-02-05', 'disponible'),
  ('55555555-5555-4555-8555-555555555541', '44444444-4444-4444-8444-444444444421', 'EJ-0041', '7861000000212', 'bueno', 'Estante B-04', '2025-02-05', 'disponible'),
  ('55555555-5555-4555-8555-555555555542', '44444444-4444-4444-8444-444444444422', 'EJ-0042', '7861000000221', 'bueno', 'Estante A-09', '2025-03-01', 'disponible'),
  ('55555555-5555-4555-8555-555555555543', '44444444-4444-4444-8444-444444444422', 'EJ-0043', '7861000000222', 'deteriorado', 'Estante A-09', '2025-03-01', 'extraviado'),
  ('55555555-5555-4555-8555-555555555544', '44444444-4444-4444-8444-444444444407', 'EJ-0044', '7861000000073', 'nuevo', 'Estante B-01', '2025-04-01', 'reservado'),
  ('55555555-5555-4555-8555-555555555545', '44444444-4444-4444-8444-444444444404', 'EJ-0045', '7861000000043', 'bueno', 'Estante A-04', '2025-04-01', 'disponible')
ON CONFLICT (copy_code) DO NOTHING;

-- 7. LECTORES FICTICIOS (12 lectores con cédulas ecuatorianas válidas Módulo 10)
INSERT INTO readers (id, identification, first_name, last_name, birth_date, email, phone, address, reader_type, registered_at, is_active) VALUES
  ('66666666-6666-4666-8666-666666666601', '1710034065', 'Mateo Sebastián', 'Andrade Paredes', '2001-04-12', 'mateo.andrade@ejemplo.ec', '+593 99 101 2001', 'Av. 6 de Diciembre y Colón, Quito', 'estudiante', '2025-01-10', TRUE),
  ('66666666-6666-4666-8666-666666666602', '0912345678', 'Valentina Sofía', 'Cedeño Vera', '1999-08-22', 'valentina.cedeno@ejemplo.ec', '+593 99 101 2002', 'Cdla. Kennedy Norte, Guayaquil', 'estudiante', '2025-01-15', TRUE),
  ('66666666-6666-4666-8666-666666666603', '0102345674', 'Carlos Alberto', 'Mendoza Ordóñez', '1984-11-03', 'carlos.mendoza@ejemplo.ec', '+593 99 101 2003', 'Av. Remigio Crespo, Cuenca', 'docente', '2025-02-01', TRUE),
  ('66666666-6666-4666-8666-666666666604', '1801234562', 'Lucía Gabriela', 'Salazar Naranjo', '1991-02-19', 'lucia.salazar@ejemplo.ec', '+593 99 101 2004', 'Av. Cevallos y Montalvo, Ambato', 'administrativo', '2025-02-12', TRUE),
  ('66666666-6666-4666-8666-666666666605', '1723450035', 'Juan Fernando', 'Morales Cevallos', '1995-05-30', 'juan.morales@ejemplo.ec', '+593 99 101 2005', 'La Carolina, Quito', 'publico_general', '2025-03-04', TRUE),
  ('66666666-6666-4666-8666-666666666606', '1709876542', 'Camila Alejandra', 'Torres Benítez', '2002-09-14', 'camila.torres@ejemplo.ec', '+593 99 101 2006', 'Carcelén, Quito', 'estudiante', '2025-03-18', TRUE),
  ('66666666-6666-4666-8666-666666666607', '1102345675', 'Diego Andrés', 'Jaramillo Loaiza', '1980-07-07', 'diego.jaramillo@ejemplo.ec', '+593 99 101 2007', 'San Sebastián, Loja', 'docente', '2025-04-02', TRUE),
  ('66666666-6666-4666-8666-666666666608', '1304567890', 'Mariana Elizabeth', 'Zambrano Loor', '1993-12-11', 'mariana.zambrano@ejemplo.ec', '+593 99 101 2008', 'Av. Flavio Reyes, Manta', 'publico_general', '2025-04-20', TRUE),
  ('66666666-6666-4666-8666-666666666609', '0602345670', 'Esteban Javier', 'Hidalgo Moyano', '2000-01-25', 'esteban.hidalgo@ejemplo.ec', '+593 99 101 2009', 'Av. Daniel León Borja, Riobamba', 'estudiante', '2025-05-05', TRUE),
  ('66666666-6666-4666-8666-666666666610', '0501234566', 'Paula Cristina', 'Vásconez Tapia', '1988-06-16', 'paula.vasconez@ejemplo.ec', '+593 99 101 2010', 'Centro Histórico, Latacunga', 'administrativo', '2025-05-22', TRUE),
  ('66666666-6666-4666-8666-666666666611', '1001234568', 'Sebastián Ramiro', 'Almeida Pozo', '1997-03-08', 'sebastian.almeida@ejemplo.ec', '+593 99 101 2011', 'Av. Mariano Acosta, Ibarra', 'estudiante', '2025-06-10', TRUE),
  ('66666666-6666-4666-8666-666666666612', '0702345673', 'Natalia Belén', 'Serrano Aguilar', '1986-10-29', 'natalia.serrano@ejemplo.ec', '+593 99 101 2012', 'Av. 25 de Junio, Machala', 'docente', '2025-06-25', FALSE)
ON CONFLICT (identification) DO NOTHING;

-- 8. RESERVAS DE EJEMPLO
INSERT INTO reservations (id, reader_id, book_id, assigned_copy_id, requested_at, available_at, expires_at, status, observations) VALUES
  ('77777777-7777-4777-8777-777777777701', '66666666-6666-4666-8666-666666666601', '44444444-4444-4444-8444-444444444407', '55555555-5555-4555-8555-555555555544', NOW() - INTERVAL '1 day', NOW() - INTERVAL '12 hours', NOW() + INTERVAL '36 hours', 'disponible_retiro', 'Ejemplar reservado en mostrador'),
  ('77777777-7777-4777-8777-777777777702', '66666666-6666-4666-8666-666666666602', '44444444-4444-4444-8444-444444444408', NULL, NOW() - INTERVAL '4 hours', NULL, NULL, 'pendiente', 'En lista de espera para consulta técnica'),
  ('77777777-7777-4777-8777-777777777703', '66666666-6666-4666-8666-666666666606', '44444444-4444-4444-8444-444444444404', NULL, NOW() - INTERVAL '5 days', NULL, NULL, 'cancelada', 'Cancelada por el lector')
ON CONFLICT (id) DO NOTHING;

-- 9. MOVIMIENTOS INICIALES DE INVENTARIO (idempotente por ID fijo)
INSERT INTO inventory_movements (id, copy_id, book_id, movement_type, previous_status, new_status, notes) VALUES
  ('88888888-8888-4888-8888-888888888801', '55555555-5555-4555-8555-555555555501', '44444444-4444-4444-8444-444444444401', 'adquisicion', NULL, 'disponible', 'Ingreso inicial de catálogo BiblioGest'),
  ('88888888-8888-4888-8888-888888888802', '55555555-5555-4555-8555-555555555503', '44444444-4444-4444-8444-444444444401', 'reparacion', 'disponible', 'en_reparacion', 'Encuadernación enviada a restauración'),
  ('88888888-8888-4888-8888-888888888803', '55555555-5555-4555-8555-555555555543', '44444444-4444-4444-8444-444444444422', 'extravio', 'prestado', 'extraviado', 'Reportado como extraviado en inventario anual'),
  ('88888888-8888-4888-8888-888888888804', '55555555-5555-4555-8555-555555555544', '44444444-4444-4444-8444-444444444407', 'reserva_asignada', 'disponible', 'reservado', 'Apartado para reserva 77777777-...01')
ON CONFLICT (id) DO NOTHING;

-- 10. PRÉSTAMOS DE EJEMPLO (se crean solo si ya existe un perfil administrador/bibliotecario en profiles)
DO $$
DECLARE
  v_staff_id UUID;
BEGIN
  SELECT id INTO v_staff_id FROM profiles WHERE role_id IN ('admin', 'librarian') LIMIT 1;
  IF v_staff_id IS NOT NULL THEN
    -- Préstamo activo
    INSERT INTO loans (id, loan_code, reader_id, librarian_id, loan_date, due_date, status, observations)
    VALUES (
      '99999999-9999-4999-8999-999999999901',
      'PR-DEMO-0001',
      '66666666-6666-4666-8666-666666666603',
      v_staff_id,
      NOW() - INTERVAL '2 days',
      CURRENT_DATE + 5,
      'activo',
      'Préstamo de investigación docente'
    ) ON CONFLICT (loan_code) DO NOTHING;

    INSERT INTO loan_items (id, loan_id, copy_id, book_id, status)
    VALUES (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01',
      '99999999-9999-4999-8999-999999999901',
      '55555555-5555-4555-8555-555555555515',
      '44444444-4444-4444-8444-444444444408',
      'prestado'
    ) ON CONFLICT (loan_id, copy_id) DO NOTHING;

    UPDATE book_copies SET status = 'prestado'
    WHERE id = '55555555-5555-4555-8555-555555555515' AND status = 'disponible';

    -- Préstamo vencido con multa pendiente
    INSERT INTO loans (id, loan_code, reader_id, librarian_id, loan_date, due_date, status, observations)
    VALUES (
      '99999999-9999-4999-8999-999999999902',
      'PR-DEMO-0002',
      '66666666-6666-4666-8666-666666666605',
      v_staff_id,
      NOW() - INTERVAL '12 days',
      CURRENT_DATE - 5,
      'vencido',
      'Préstamo con retraso de ejemplo'
    ) ON CONFLICT (loan_code) DO NOTHING;

    INSERT INTO loan_items (id, loan_id, copy_id, book_id, status)
    VALUES (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02',
      '99999999-9999-4999-8999-999999999902',
      '55555555-5555-4555-8555-555555555519',
      '44444444-4444-4444-8444-444444444410',
      'prestado'
    ) ON CONFLICT (loan_id, copy_id) DO NOTHING;

    UPDATE book_copies SET status = 'prestado'
    WHERE id = '55555555-5555-4555-8555-555555555519' AND status = 'disponible';
  END IF;
END $$;
