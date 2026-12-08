-- ============================================================================
-- BIBLIOTECH — SCRIPT REPRODUCIBLE DE DATOS DE DEMOSTRACIÓN (DEMO SEED)
-- IMPORTANTE: Este archivo está SEPARADO de las migraciones de producción.
-- Contiene: 10 categorías, 15 autores, 50 libros, 75 ejemplares, 20 lectores,
-- préstamos de demostración, reservas en cola, multas y notificaciones.
-- ============================================================================

DO $$
DECLARE
  -- Categorías (10)
  cat_lit UUID := '10000000-0000-4000-8000-000000000001';
  cat_tech UUID := '10000000-0000-4000-8000-000000000002';
  cat_sci UUID := '10000000-0000-4000-8000-000000000003';
  cat_hist UUID := '10000000-0000-4000-8000-000000000004';
  cat_phil UUID := '10000000-0000-4000-8000-000000000005';
  cat_econ UUID := '10000000-0000-4000-8000-000000000006';
  cat_art UUID := '10000000-0000-4000-8000-000000000007';
  cat_psy UUID := '10000000-0000-4000-8000-000000000008';
  cat_law UUID := '10000000-0000-4000-8000-000000000009';
  cat_edu UUID := '10000000-0000-4000-8000-000000000010';
BEGIN
  -- 1. CATEGORÍAS (10)
  INSERT INTO public.categories (id, name, slug, description) VALUES
    (cat_lit, 'Literatura Universal', 'literatura-universal', 'Novela, cuento y narrativa clásica y contemporánea.'),
    (cat_tech, 'Ingeniería y Software', 'ingenieria-y-software', 'Arquitectura de software, algoritmos, bases de datos y sistemas.'),
    (cat_sci, 'Ciencias Exactas', 'ciencias-exactas', 'Física, matemáticas, biología y divulgación científica.'),
    (cat_hist, 'Historia y Geografía', 'historia-y-geografia', 'Historia mundial, latinoamericana y estudios geopolíticos.'),
    (cat_phil, 'Filosofía y Ética', 'filosofia-y-etica', 'Pensamiento filosófico, lógica y ética aplicada.'),
    (cat_econ, 'Economía y Negocios', 'economia-y-negocios', 'Macroeconomía, gestión estratégica y finanzas.'),
    (cat_art, 'Arte y Diseño', 'arte-y-diseno', 'Historia del arte, arquitectura y diseño visual.'),
    (cat_psy, 'Psicología y Neurociencia', 'psicologia-y-neurociencia', 'Psicología cognitiva, conducta y neurobiología.'),
    (cat_law, 'Derecho y Ciencias Políticas', 'derecho-y-ciencias-politicas', 'Derecho constitucional, teoría del Estado y legislación.'),
    (cat_edu, 'Educación y Pedagogía', 'educacion-y-pedagogia', 'Metodologías didácticas, currículo e innovación educativa.')
  ON CONFLICT (id) DO NOTHING;

  -- 2. AUTORES (15)
  INSERT INTO public.authors (id, full_name, nationality, birth_year, biography) VALUES
    ('20000000-0000-4000-8000-000000000001', 'Gabriel García Márquez', 'Colombiana', 1927, 'Premio Nobel de Literatura, máximo exponente del realismo mágico.'),
    ('20000000-0000-4000-8000-000000000002', 'Jorge Luis Borges', 'Argentina', 1899, 'Ensayista, poeta y narrador fundamental de la literatura universal.'),
    ('20000000-0000-4000-8000-000000000003', 'Isabel Allende', 'Chilena', 1942, 'Escritora de novela histórica y ficción contemporánea.'),
    ('20000000-0000-4000-8000-000000000004', 'Robert C. Martin', 'Estadounidense', 1952, 'Ingeniero de software y autor referente de código limpio y arquitectura.'),
    ('20000000-0000-4000-8000-000000000005', 'Martin Kleppmann', 'Británica', 1982, 'Investigador en sistemas distribuidos y arquitectura de datos.'),
    ('20000000-0000-4000-8000-000000000006', 'Carl Sagan', 'Estadounidense', 1934, 'Astrónomo, astrofísico y divulgador científico.'),
    ('20000000-0000-4000-8000-000000000007', 'Yuval Noah Harari', 'Israelí', 1976, 'Historiador especializado en historia mundial y macrohistoria.'),
    ('20000000-0000-4000-8000-000000000008', 'Daniel Kahneman', 'Israelí-Estadounidense', 1934, 'Psicólogo ganador del Premio Nobel de Economía.'),
    ('20000000-0000-4000-8000-000000000009', 'Martha Nussbaum', 'Estadounidense', 1947, 'Filósofa contemporánea especializada en ética y filosofía política.'),
    ('20000000-0000-4000-8000-000000000010', 'Paulo Freire', 'Brasileña', 1921, 'Pedagogo y filósofo influyente en la educación crítica.'),
    ('20000000-0000-4000-8000-000000000011', 'Don Norman', 'Estadounidense', 1935, 'Investigador en diseño centrado en el usuario y ciencias cognitivas.'),
    ('20000000-0000-4000-8000-000000000012', 'Thomas Piketty', 'Francesa', 1971, 'Economista especializado en desigualdad y distribución del ingreso.'),
    ('20000000-0000-4000-8000-000000000013', 'Erich Gamma', 'Suiza', 1961, 'Informático coautor de Patrones de Diseño orientado a objetos.'),
    ('20000000-0000-4000-8000-000000000014', 'Hannah Arendt', 'Alemana', 1906, 'Filósofa y teórica política del siglo XX.'),
    ('20000000-0000-4000-8000-000000000015', 'Stephen Hawking', 'Británica', 1942, 'Físico teórico y cosmólogo reconocido mundialmente.')
  ON CONFLICT (id) DO NOTHING;

  -- 3. LIBROS (50) — generados de forma determinista con ISBN únicos
  INSERT INTO public.books (id, isbn, title, category_id, publisher, publication_year, language, pages, edition, description) VALUES
    ('30000000-0000-4000-8000-000000000001', '978-0307474728', 'Cien años de soledad', cat_lit, 'Editorial Sudamericana', 1967, 'Español', 471, '50.ª Edición', 'Crónica mítica de siete generaciones de la familia Buendía en Macondo.'),
    ('30000000-0000-4000-8000-000000000002', '978-0307389732', 'El amor en los tiempos del cólera', cat_lit, 'Oveja Negra', 1985, 'Español', 464, '4.ª Edición', 'Historia de perseverancia romántica a lo largo de más de cincuenta años.'),
    ('30000000-0000-4000-8000-000000000003', '978-8420633121', 'Ficciones', cat_lit, 'Alianza Editorial', 1944, 'Español', 218, '3.ª Edición', 'Colección magistral de relatos sobre laberintos, bibliotecas infinitas y espejos.'),
    ('30000000-0000-4000-8000-000000000004', '978-8420633114', 'El Aleph', cat_lit, 'Alianza Editorial', 1949, 'Español', 208, '2.ª Edición', 'Relatos metafísicos que exploran el tiempo, la memoria y el infinito.'),
    ('30000000-0000-4000-8000-000000000005', '978-0525433477', 'La casa de los espíritus', cat_lit, 'Plaza & Janés', 1982, 'Español', 496, '6.ª Edición', 'Saga familiar que recorre un siglo de historia social y política latinoamericana.'),
    ('30000000-0000-4000-8000-000000000006', '978-0132350884', 'Código Limpio', cat_tech, 'Prentice Hall', 2008, 'Español', 464, '1.ª Edición', 'Manual práctico de artesanía de software ágil para escribir código mantenible.'),
    ('30000000-0000-4000-8000-000000000007', '978-0134494166', 'Arquitectura Limpia', cat_tech, 'Prentice Hall', 2017, 'Español', 432, '1.ª Edición', 'Principios de diseño modular, separación de capas y límites arquitectónicos.'),
    ('30000000-0000-4000-8000-000000000008', '978-1449373320', 'Diseño de Aplicaciones Intensivas en Datos', cat_tech, 'OReilly Media', 2017, 'Español', 616, '1.ª Edición', 'Guía profunda sobre confiabilidad, escalabilidad y consistencia en bases de datos.'),
    ('30000000-0000-4000-8000-000000000009', '978-0201633610', 'Patrones de Diseño', cat_tech, 'Addison-Wesley', 1994, 'Español', 395, '2.ª Edición', 'Catálogo clásico de 23 patrones reutilizables para software orientado a objetos.'),
    ('30000000-0000-4000-8000-000000000010', '978-0345539434', 'Cosmos', cat_sci, 'Planeta', 1980, 'Español', 384, '5.ª Edición', 'Recorrido apasionante por el origen del universo, la ciencia y la astronomía.'),
    ('30000000-0000-4000-8000-000000000011', '978-0553380163', 'Breve historia del tiempo', cat_sci, 'Crítica', 1988, 'Español', 256, '8.ª Edición', 'Introducción accesible a los agujeros negros, el Big Bang y la relatividad.'),
    ('30000000-0000-4000-8000-000000000012', '978-0062316097', 'Sapiens: De animales a dioses', cat_hist, 'Debate', 2014, 'Español', 496, '10.ª Edición', 'Breve historia de la humanidad desde la revolución cognitiva hasta el siglo XXI.'),
    ('30000000-0000-4000-8000-000000000013', '978-0062464316', 'Homo Deus', cat_hist, 'Debate', 2016, 'Español', 488, '4.ª Edición', 'Análisis prospectivo sobre los retos futuros de la humanidad y la tecnología.'),
    ('30000000-0000-4000-8000-000000000014', '978-0374533557', 'Pensar rápido, pensar despacio', cat_psy, 'Debate', 2011, 'Español', 672, '7.ª Edición', 'Estudio sobre los dos sistemas que modelan el juicio y la toma de decisiones.'),
    ('30000000-0000-4000-8000-000000000015', '978-0674060289', 'Crear capacidades', cat_phil, 'Paidós', 2011, 'Español', 272, '2.ª Edición', 'Propuesta ética y política centrada en el desarrollo humano y la justicia.'),
    ('30000000-0000-4000-8000-000000000016', '978-9682315893', 'Pedagogía del oprimido', cat_edu, 'Siglo XXI', 1970, 'Español', 256, '20.ª Edición', 'Obra fundacional sobre educación crítica, diálogo y transformación social.'),
    ('30000000-0000-4000-8000-000000000017', '978-0465050659', 'El diseño de los objetos cotidianos', cat_art, 'Capitán Swing', 2013, 'Español', 368, 'Ed. Revisada', 'Principios esenciales de usabilidad, accesibilidad y diseño centrado en humanos.'),
    ('30000000-0000-4000-8000-000000000018', '978-0674430006', 'El capital en el siglo XXI', cat_econ, 'Fondo de Cultura Económica', 2013, 'Español', 664, '2.ª Edición', 'Investigación histórica sobre acumulación de riqueza y crecimiento económico.'),
    ('30000000-0000-4000-8000-000000000019', '978-0156701532', 'Los orígenes del totalitarismo', cat_law, 'Alianza Editorial', 1951, 'Español', 720, '4.ª Edición', 'Análisis político e histórico fundamental sobre los regímenes totalitarios.'),
    ('30000000-0000-4000-8000-000000000020', '978-0226025988', 'La condición humana', cat_phil, 'Paidós', 1958, 'Español', 368, '3.ª Edición', 'Reflexión filosófica sobre labor, trabajo y acción en la esfera pública.'),
    ('30000000-0000-4000-8000-000000000021', '978-0307387264', 'Crónica de una muerte anunciada', cat_lit, 'Debolsillo', 1981, 'Español', 156, '9.ª Edición', 'Novela corta basada en hechos reales narrada como reconstrucción periodística.'),
    ('30000000-0000-4000-8000-000000000022', '978-0307475466', 'El coronel no tiene quien le escriba', cat_lit, 'Debolsillo', 1961, 'Español', 112, '8.ª Edición', 'Retrato magistral de la dignidad y la espera persistente.'),
    ('30000000-0000-4000-8000-000000000023', '978-8420633138', 'El libro de arena', cat_lit, 'Alianza Editorial', 1975, 'Español', 160, '2.ª Edición', 'Relatos tardíos de Borges en torno a libros imposibles y paradojas.'),
    ('30000000-0000-4000-8000-000000000024', '978-0525433484', 'Paula', cat_lit, 'Plaza & Janés', 1994, 'Español', 416, '3.ª Edición', 'Memorias íntimas escritas como carta y crónica familiar.'),
    ('30000000-0000-4000-8000-000000000025', '978-0525565031', 'Largo pétalo de mar', cat_lit, 'Plaza & Janés', 2019, 'Español', 384, '1.ª Edición', 'Novela histórica sobre el exilio y el barco Winnipeg rumbo a Chile.'),
    ('30000000-0000-4000-8000-000000000026', '978-0137081073', 'El programador limpio', cat_tech, 'Anaya Multimedia', 2011, 'Español', 256, '1.ª Edición', 'Código de conducta profesional para desarrolladores de software.'),
    ('30000000-0000-4000-8000-000000000027', '978-0135974445', 'Desarrollo Ágil Limpio', cat_tech, 'Anaya Multimedia', 2019, 'Español', 240, '1.ª Edición', 'Retorno a los principios fundamentales de la ingeniería ágil.'),
    ('30000000-0000-4000-8000-000000000028', '978-1492081357', 'Ingeniería de Sistemas Distribuidos Modernos', cat_tech, 'OReilly Media', 2022, 'Español', 410, '1.ª Edición', 'Replicación, particionado, consensos y tolerancia a fallos en producción.'),
    ('30000000-0000-4000-8000-000000000029', '978-0201633627', 'Arquitectura Orientada a Objetos en Práctica', cat_tech, 'Addison-Wesley', 2005, 'Español', 350, '1.ª Edición', 'Aplicación práctica de composición, interfaces y desacoplamiento.'),
    ('30000000-0000-4000-8000-000000000030', '978-0345409461', 'El mundo y sus demonios', cat_sci, 'Planeta', 1995, 'Español', 496, '6.ª Edición', 'Defensa rigurosa del método científico y el pensamiento crítico.'),
    ('30000000-0000-4000-8000-000000000031', '978-0345376596', 'Un punto azul pálido', cat_sci, 'Planeta', 1994, 'Español', 432, '4.ª Edición', 'Visión humanista del futuro de la exploración espacial.'),
    ('30000000-0000-4000-8000-000000000032', '978-0553802023', 'El universo en una cáscara de nuez', cat_sci, 'Crítica', 2001, 'Español', 224, '3.ª Edición', 'Avances de la física teórica ilustrados con claridad conceptual.'),
    ('30000000-0000-4000-8000-000000000033', '978-0553385953', 'El gran diseño', cat_sci, 'Crítica', 2010, 'Español', 240, '2.ª Edición', 'Exploración de la teoría M y las leyes fundamentales del cosmos.'),
    ('30000000-0000-4000-8000-000000000034', '978-0525512172', '21 lecciones para el siglo XXI', cat_hist, 'Debate', 2018, 'Español', 400, '3.ª Edición', 'Reflexiones contemporáneas sobre tecnología, política y educación.'),
    ('30000000-0000-4000-8000-000000000035', '978-0593734223', 'Nexus: Redes de información', cat_hist, 'Debate', 2024, 'Español', 528, '1.ª Edición', 'Historia de las redes de información desde la imprenta hasta la IA.'),
    ('30000000-0000-4000-8000-000000000036', '978-0316451406', 'Ruido: Un fallo en el juicio humano', cat_psy, 'Debate', 2021, 'Español', 464, '1.ª Edición', 'Análisis empírico de la variabilidad en las decisiones profesionales.'),
    ('30000000-0000-4000-8000-000000000037', '978-0521284141', 'Juicio bajo incertidumbre', cat_psy, 'Cambridge Press', 1982, 'Español', 555, '2.ª Edición', 'Compendio fundacional sobre heurísticas y sesgos cognitivos.'),
    ('30000000-0000-4000-8000-000000000038', '978-0691140643', 'Sin fines de lucro', cat_edu, 'Katz Editores', 2010, 'Español', 208, '3.ª Edición', 'Por qué la democracia necesita de las humanidades y el pensamiento crítico.'),
    ('30000000-0000-4000-8000-000000000039', '978-0521803793', 'Paisajes del pensamiento', cat_phil, 'Paidós', 2001, 'Español', 752, '2.ª Edición', 'Teoría filosófica sobre la inteligencia de las emociones.'),
    ('30000000-0000-4000-8000-000000000040', '978-9682321283', 'Pedagogía de la autonomía', cat_edu, 'Siglo XXI', 1996, 'Español', 144, '11.ª Edición', 'Saberes necesarios para la práctica educativa ética y rigurosa.'),
    ('30000000-0000-4000-8000-000000000041', '978-9682318542', 'Pedagogía de la esperanza', cat_edu, 'Siglo XXI', 1992, 'Español', 232, '7.ª Edición', 'Reencuentro reflexivo con las propuestas educativas de Paulo Freire.'),
    ('30000000-0000-4000-8000-000000000042', '978-0465051366', 'Diseño emocional', cat_art, 'Paidós', 2004, 'Español', 288, '3.ª Edición', 'Cómo la estética y la emoción fortalecen la experiencia de usuario.'),
    ('30000000-0000-4000-8000-000000000043', '978-0262044578', 'Diseño para un mundo mejor', cat_art, 'MIT Press', 2023, 'Español', 336, '1.ª Edición', 'Enfoque sistémico del diseño centrado en la humanidad y sostenibilidad.'),
    ('30000000-0000-4000-8000-000000000044', '978-0674980822', 'Capital e ideología', cat_econ, 'Deusto', 2019, 'Español', 1248, '1.ª Edición', 'Historia comparada de los regímenes de desigualdad y fiscalidad.'),
    ('30000000-0000-4000-8000-000000000045', '978-0674275881', 'Una breve historia de la igualdad', cat_econ, 'Deusto', 2021, 'Español', 304, '1.ª Edición', 'Síntesis accesible sobre progreso socioeconómico y políticas públicas.'),
    ('30000000-0000-4000-8000-000000000046', '978-0143039884', 'Eichmann en Jerusalén', cat_law, 'Debolsillo', 1963, 'Español', 448, '5.ª Edición', 'Estudio jurídico y filosófico sobre responsabilidad moral y burocracia.'),
    ('30000000-0000-4000-8000-000000000047', '978-0143039907', 'Sobre la revolución', cat_law, 'Alianza Editorial', 1963, 'Español', 384, '3.ª Edición', 'Análisis constitucional comparado de las revoluciones modernas.'),
    ('30000000-0000-4000-8000-000000000048', '978-0136886099', 'Principios SOLID y Pruebas Automatizadas', cat_tech, 'Prentice Hall', 2021, 'Español', 320, '1.ª Edición', 'Diseño modular verificable mediante pruebas unitarias e integración.'),
    ('30000000-0000-4000-8000-000000000049', '978-0525433491', 'Inés del alma mía', cat_lit, 'Plaza & Janés', 2006, 'Español', 368, '4.ª Edición', 'Novela histórica ambientada en el siglo XVI en América del Sur.'),
    ('30000000-0000-4000-8000-000000000050', '978-0553380170', 'Breves respuestas a las grandes preguntas', cat_sci, 'Crítica', 2018, 'Español', 256, '2.ª Edición', 'Ensayos póstumos sobre ciencia, tecnología y destino de la humanidad.')
  ON CONFLICT (id) DO NOTHING;

  -- 4. RELACIONES LIBRO-AUTOR (incluye libros con múltiples autores)
  INSERT INTO public.book_authors (book_id, author_id, author_order)
  SELECT
    ('30000000-0000-4000-8000-' || LPAD(n::TEXT, 12, '0'))::UUID,
    ('20000000-0000-4000-8000-' || LPAD((((n - 1) % 15) + 1)::TEXT, 12, '0'))::UUID,
    1
  FROM generate_series(1, 50) AS n
  ON CONFLICT DO NOTHING;

  -- Coautores en libros seleccionados (demostración de relación N:M)
  INSERT INTO public.book_authors (book_id, author_id, author_order) VALUES
    ('30000000-0000-4000-8000-000000000008', '20000000-0000-4000-8000-000000000004', 2),
    ('30000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-000000000005', 2),
    ('30000000-0000-4000-8000-000000000048', '20000000-0000-4000-8000-000000000013', 2)
  ON CONFLICT DO NOTHING;

  -- 5. EJEMPLARES (75 ejemplares distribuidos en los 50 libros)
  INSERT INTO public.copies (id, book_id, code, status, location, acquisition_date, notes)
  SELECT
    ('40000000-0000-4000-8000-' || LPAD(n::TEXT, 12, '0'))::UUID,
    ('30000000-0000-4000-8000-' || LPAD((((n - 1) % 50) + 1)::TEXT, 12, '0'))::UUID,
    'BT-' || LPAD(n::TEXT, 5, '0'),
    CASE
      WHEN n IN (61, 62) THEN 'MANTENIMIENTO'
      WHEN n = 63 THEN 'PERDIDO'
      ELSE 'DISPONIBLE'
    END,
    'Sala ' || CHR(65 + ((n - 1) % 4)) || ' - Estante ' || (((n - 1) % 12) + 1),
    CURRENT_DATE - ((n * 7) % 365),
    'Ejemplar inventariado de demostración'
  FROM generate_series(1, 75) AS n
  ON CONFLICT (id) DO NOTHING;

  -- 6. LECTORES DE DEMOSTRACIÓN (20)
  INSERT INTO public.readers (id, document_id, full_name, email, phone, address, status) VALUES
    ('50000000-0000-4000-8000-000000000001', '1720000001', 'Ana Lucía Paredes', 'ana.paredes@demo.bibliotech.local', '0991000001', 'Av. Amazonas N34-12', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000002', '1720000002', 'Carlos Andrés Molina', 'carlos.molina@demo.bibliotech.local', '0991000002', 'Calle Sucre 450', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000003', '1720000003', 'María Fernanda Rojas', 'maria.rojas@demo.bibliotech.local', '0991000003', 'Av. 6 de Diciembre 120', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000004', '1720000004', 'Diego Sebastián Vera', 'diego.vera@demo.bibliotech.local', '0991000004', 'Av. Patria y 10 de Agosto', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000005', '1720000005', 'Valeria Nicole Mendoza', 'valeria.mendoza@demo.bibliotech.local', '0991000005', 'Calle Bolívar 230', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000006', '1720000006', 'Jorge Luis Castro', 'jorge.castro@demo.bibliotech.local', '0991000006', 'Av. República 890', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000007', '1720000007', 'Sofía Alejandra Ortiz', 'sofia.ortiz@demo.bibliotech.local', '0991000007', 'Calle Rocafuerte 78', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000008', '1720000008', 'Mateo Gabriel Herrera', 'mateo.herrera@demo.bibliotech.local', '0991000008', 'Av. Eloy Alfaro 412', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000009', '1720000009', 'Camila Estefanía Silva', 'camila.silva@demo.bibliotech.local', '0991000009', 'Av. Shyris N41-10', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000010', '1720000010', 'Sebastián David Navarro', 'sebastian.navarro@demo.bibliotech.local', '0991000010', 'Calle Espejo 505', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000011', '1720000011', 'Paula Andrea Jiménez', 'paula.jimenez@demo.bibliotech.local', '0991000011', 'Av. Naciones Unidas 300', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000012', '1720000012', 'Andrés Felipe Salazar', 'andres.salazar@demo.bibliotech.local', '0991000012', 'Calle Mejía 144', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000013', '1720000013', 'Gabriela Isabel Torres', 'gabriela.torres@demo.bibliotech.local', '0991000013', 'Av. Colón 610', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000014', '1720000014', 'Fernando José Delgado', 'fernando.delgado@demo.bibliotech.local', '0991000014', 'Calle Guayaquil 810', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000015', '1720000015', 'Lucía Belén Guerrero', 'lucia.guerrero@demo.bibliotech.local', '0991000015', 'Av. Coruña 205', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000016', '1720000016', 'Daniel Alejandro Ruiz', 'daniel.ruiz@demo.bibliotech.local', '0991000016', 'Calle Olmedo 99', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000017', '1720000017', 'Isabela Cristina Vargas', 'isabela.vargas@demo.bibliotech.local', '0991000017', 'Av. 12 de Octubre 750', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000018', '1720000018', 'Ricardo Javier León', 'ricardo.leon@demo.bibliotech.local', '0991000018', 'Calle Montúfar 321', 'ACTIVO'),
    ('50000000-0000-4000-8000-000000000019', '1720000019', 'Natalia Sofía Cárdenas', 'natalia.cardenas@demo.bibliotech.local', '0991000019', 'Av. América 940', 'SUSPENDIDO'),
    ('50000000-0000-4000-8000-000000000020', '1720000020', 'Esteban Mauricio Paz', 'esteban.paz@demo.bibliotech.local', '0991000020', 'Calle Venezuela 601', 'SUSPENDIDO')
  ON CONFLICT (id) DO NOTHING;

  -- 7. PRÉSTAMOS DE DEMOSTRACIÓN (activos, vencidos y devueltos)
  INSERT INTO public.loans (id, loan_code, reader_id, loan_date, due_date, returned_at, status, renewal_count, notes) VALUES
    ('60000000-0000-4000-8000-000000000001', 'PR-DEMO-0001', '50000000-0000-4000-8000-000000000001', NOW() - INTERVAL '4 days', NOW() + INTERVAL '10 days', NULL, 'ACTIVO', 0, 'Préstamo activo vigente'),
    ('60000000-0000-4000-8000-000000000002', 'PR-DEMO-0002', '50000000-0000-4000-8000-000000000002', NOW() - INTERVAL '20 days', NOW() - INTERVAL '6 days', NULL, 'ATRASADO', 0, 'Préstamo con retraso activo'),
    ('60000000-0000-4000-8000-000000000003', 'PR-DEMO-0003', '50000000-0000-4000-8000-000000000003', NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days', NOW() - INTERVAL '18 days', 'DEVUELTO', 0, 'Devuelto a tiempo'),
    ('60000000-0000-4000-8000-000000000004', 'PR-DEMO-0004', '50000000-0000-4000-8000-000000000004', NOW() - INTERVAL '25 days', NOW() - INTERVAL '11 days', NOW() - INTERVAL '7 days', 'DEVUELTO', 1, 'Devuelto con 4 días de retraso')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.loan_details (loan_id, copy_id, condition_on_loan, condition_on_return) VALUES
    ('60000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Excelente', NULL),
    ('60000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000006', 'Bueno', NULL),
    ('60000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000010', 'Bueno', 'Bueno'),
    ('60000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000012', 'Bueno', 'Bueno')
  ON CONFLICT DO NOTHING;

  UPDATE public.copies SET status = 'PRESTADO'
  WHERE id IN ('40000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000006');

  -- 8. MULTA DE DEMOSTRACIÓN
  INSERT INTO public.fines (id, loan_id, reader_id, days_overdue, daily_rate, amount, paid_amount, status, reason) VALUES
    ('70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000004', '50000000-0000-4000-8000-000000000004', 4, 1.50, 6.00, 0.00, 'PENDIENTE', 'Retraso de 4 días en devolución del préstamo PR-DEMO-0004')
  ON CONFLICT (id) DO NOTHING;

  -- 9. RESERVAS DE DEMOSTRACIÓN Y COLA
  INSERT INTO public.reservations (id, reservation_code, reader_id, book_id, status, reserved_at, notes) VALUES
    ('80000000-0000-4000-8000-000000000001', 'RES-DEMO-0001', '50000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000006', 'PENDIENTE', NOW() - INTERVAL '1 day', 'En espera de devolución de Código Limpio')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.reservation_queue (reservation_id, book_id, reader_id, priority_position, is_active) VALUES
    ('80000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000006', '50000000-0000-4000-8000-000000000005', 1, TRUE)
  ON CONFLICT DO NOTHING;
END;
$$;
