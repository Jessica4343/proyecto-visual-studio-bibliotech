import type {
  AuditLog,
  Author,
  Book,
  Category,
  Copy,
  Fine,
  Loan,
  Notification,
  Payment,
  Reader,
  Reservation,
  RoleCode,
  SystemSettings,
} from '@/types/models';
import { hashPassword } from '@/lib/auth/crypto';

export interface LocalUserRecord {
  id: string;
  email: string;
  fullName: string;
  role: RoleCode;
  phone: string | null;
  passwordHash: string;
  readerId: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface LocalDatabaseState {
  version: number;
  users: LocalUserRecord[];
  categories: Category[];
  authors: Author[];
  books: Book[];
  copies: Copy[];
  readers: Reader[];
  loans: Loan[];
  reservations: Reservation[];
  fines: Fine[];
  payments: Payment[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  settings: SystemSettings;
  passwordResetRequests: Array<{ email: string; requestedAt: string }>;
}

const nowIso = () => new Date().toISOString();
const daysOffsetIso = (days: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
};
const dateOnlyOffset = (days: number) => daysOffsetIso(days).slice(0, 10);

export function createInitialLocalState(includeDemoData: boolean): LocalDatabaseState {
  const ts = nowIso();

  const settings: SystemSettings = {
    loanDurationDays: 14,
    maxActiveLoansPerReader: 3,
    maxRenewalsPerLoan: 2,
    renewalExtensionDays: 7,
    dailyFineRate: 1.5,
    reservationHoldDays: 3,
    libraryName: 'BiblioTech — Biblioteca Central',
  };

  // Cuentas administrativas: toman sus credenciales privadas desde variables de entorno (.env.local)
  // para no exponer contraseñas activas en el repositorio público.
  const adminEmail = process.env.BIBLIOTECH_ADMIN_EMAIL?.trim().toLowerCase() || 'admin@bibliotech.edu';
  const adminPassword = process.env.BIBLIOTECH_ADMIN_PASSWORD?.trim() || 'Admin1234!';
  const librarianEmail = process.env.BIBLIOTECH_LIBRARIAN_EMAIL?.trim().toLowerCase() || 'bibliotecario@bibliotech.edu';
  const librarianPassword = process.env.BIBLIOTECH_LIBRARIAN_PASSWORD?.trim() || 'Biblio1234!';
  const demoReaderPassword = process.env.BIBLIOTECH_DEMO_READER_PASSWORD?.trim() || 'Lector1234!';

  const users: LocalUserRecord[] = [
    {
      id: 'usr-admin-001',
      email: adminEmail,
      fullName: 'Elena Vance (Administradora)',
      role: 'ADMINISTRADOR',
      phone: '0990000001',
      passwordHash: hashPassword(adminPassword),
      readerId: null,
      isActive: true,
      createdAt: ts,
    },
    {
      id: 'usr-biblio-001',
      email: librarianEmail,
      fullName: 'Marco Polo (Bibliotecario)',
      role: 'BIBLIOTECARIO',
      phone: '0990000002',
      passwordHash: hashPassword(librarianPassword),
      readerId: null,
      isActive: true,
      createdAt: ts,
    },
    {
      id: 'usr-lector-001',
      email: 'ana.paredes@demo.bibliotech.local',
      fullName: 'Ana Lucía Paredes',
      role: 'LECTOR',
      phone: '0991000001',
      passwordHash: hashPassword(demoReaderPassword),
      readerId: includeDemoData ? 'rdr-001' : null,
      isActive: true,
      createdAt: ts,
    },
  ];

  if (!includeDemoData) {
    return {
      version: 1,
      users,
      categories: [],
      authors: [],
      books: [],
      copies: [],
      readers: [],
      loans: [],
      reservations: [],
      fines: [],
      payments: [],
      notifications: [],
      auditLogs: [],
      settings,
      passwordResetRequests: [],
    };
  }

  // 10 Categorías
  const categories: Category[] = [
    { id: 'cat-01', name: 'Literatura Universal', slug: 'literatura-universal', description: 'Novela, cuento y narrativa clásica y contemporánea.', createdAt: ts, updatedAt: ts },
    { id: 'cat-02', name: 'Ingeniería y Software', slug: 'ingenieria-y-software', description: 'Arquitectura de software, algoritmos, bases de datos y sistemas.', createdAt: ts, updatedAt: ts },
    { id: 'cat-03', name: 'Ciencias Exactas', slug: 'ciencias-exactas', description: 'Física, matemáticas, biología y divulgación científica.', createdAt: ts, updatedAt: ts },
    { id: 'cat-04', name: 'Historia y Geografía', slug: 'historia-y-geografia', description: 'Historia mundial, latinoamericana y estudios geopolíticos.', createdAt: ts, updatedAt: ts },
    { id: 'cat-05', name: 'Filosofía y Ética', slug: 'filosofia-y-etica', description: 'Pensamiento filosófico, lógica y ética aplicada.', createdAt: ts, updatedAt: ts },
    { id: 'cat-06', name: 'Economía y Negocios', slug: 'economia-y-negocios', description: 'Macroeconomía, gestión estratégica y finanzas.', createdAt: ts, updatedAt: ts },
    { id: 'cat-07', name: 'Arte y Diseño', slug: 'arte-y-diseno', description: 'Historia del arte, arquitectura y diseño visual.', createdAt: ts, updatedAt: ts },
    { id: 'cat-08', name: 'Psicología y Neurociencia', slug: 'psicologia-y-neurociencia', description: 'Psicología cognitiva, conducta y neurobiología.', createdAt: ts, updatedAt: ts },
    { id: 'cat-09', name: 'Derecho y Ciencias Políticas', slug: 'derecho-y-ciencias-politicas', description: 'Derecho constitucional, teoría del Estado y legislación.', createdAt: ts, updatedAt: ts },
    { id: 'cat-10', name: 'Educación y Pedagogía', slug: 'educacion-y-pedagogia', description: 'Metodologías didácticas, currículo e innovación educativa.', createdAt: ts, updatedAt: ts },
  ];

  // 15 Autores
  const authors: Author[] = [
    { id: 'aut-01', fullName: 'Gabriel García Márquez', nationality: 'Colombiana', birthYear: 1927, biography: 'Premio Nobel de Literatura, máximo exponente del realismo mágico.', createdAt: ts, updatedAt: ts },
    { id: 'aut-02', fullName: 'Jorge Luis Borges', nationality: 'Argentina', birthYear: 1899, biography: 'Ensayista, poeta y narrador fundamental de la literatura universal.', createdAt: ts, updatedAt: ts },
    { id: 'aut-03', fullName: 'Isabel Allende', nationality: 'Chilena', birthYear: 1942, biography: 'Escritora de novela histórica y ficción contemporánea.', createdAt: ts, updatedAt: ts },
    { id: 'aut-04', fullName: 'Robert C. Martin', nationality: 'Estadounidense', birthYear: 1952, biography: 'Ingeniero de software y referente en código limpio y arquitectura.', createdAt: ts, updatedAt: ts },
    { id: 'aut-05', fullName: 'Martin Kleppmann', nationality: 'Británica', birthYear: 1982, biography: 'Investigador en sistemas distribuidos y arquitectura de datos.', createdAt: ts, updatedAt: ts },
    { id: 'aut-06', fullName: 'Carl Sagan', nationality: 'Estadounidense', birthYear: 1934, biography: 'Astrónomo, astrofísico y divulgador científico.', createdAt: ts, updatedAt: ts },
    { id: 'aut-07', fullName: 'Yuval Noah Harari', nationality: 'Israelí', birthYear: 1976, biography: 'Historiador especializado en historia mundial y macrohistoria.', createdAt: ts, updatedAt: ts },
    { id: 'aut-08', fullName: 'Daniel Kahneman', nationality: 'Israelí-Estadounidense', birthYear: 1934, biography: 'Psicólogo ganador del Premio Nobel de Economía.', createdAt: ts, updatedAt: ts },
    { id: 'aut-09', fullName: 'Martha Nussbaum', nationality: 'Estadounidense', birthYear: 1947, biography: 'Filósofa contemporánea especializada en ética y justicia.', createdAt: ts, updatedAt: ts },
    { id: 'aut-10', fullName: 'Paulo Freire', nationality: 'Brasileña', birthYear: 1921, biography: 'Pedagogo y filósofo influyente en la educación crítica.', createdAt: ts, updatedAt: ts },
    { id: 'aut-11', fullName: 'Don Norman', nationality: 'Estadounidense', birthYear: 1935, biography: 'Investigador en diseño centrado en el usuario y ciencias cognitivas.', createdAt: ts, updatedAt: ts },
    { id: 'aut-12', fullName: 'Thomas Piketty', nationality: 'Francesa', birthYear: 1971, biography: 'Economista especializado en desigualdad y distribución del ingreso.', createdAt: ts, updatedAt: ts },
    { id: 'aut-13', fullName: 'Erich Gamma', nationality: 'Suiza', birthYear: 1961, biography: 'Informático coautor de Patrones de Diseño orientado a objetos.', createdAt: ts, updatedAt: ts },
    { id: 'aut-14', fullName: 'Hannah Arendt', nationality: 'Alemana', birthYear: 1906, biography: 'Filósofa y teórica política del siglo XX.', createdAt: ts, updatedAt: ts },
    { id: 'aut-15', fullName: 'Stephen Hawking', nationality: 'Británica', birthYear: 1942, biography: 'Físico teórico y cosmólogo reconocido mundialmente.', createdAt: ts, updatedAt: ts },
  ];

  // 50 Libros
  const rawBooks: Array<[string, string, string, string[], string, number, number, string]> = [
    ['978-0307474728', 'Cien años de soledad', 'cat-01', ['aut-01'], 'Editorial Sudamericana', 1967, 471, 'Crónica mítica de siete generaciones de la familia Buendía en Macondo.'],
    ['978-0307389732', 'El amor en los tiempos del cólera', 'cat-01', ['aut-01'], 'Oveja Negra', 1985, 464, 'Historia de perseverancia romántica a lo largo de más de cincuenta años.'],
    ['978-8420633121', 'Ficciones', 'cat-01', ['aut-02'], 'Alianza Editorial', 1944, 218, 'Colección magistral de relatos sobre laberintos, bibliotecas infinitas y espejos.'],
    ['978-8420633114', 'El Aleph', 'cat-01', ['aut-02'], 'Alianza Editorial', 1949, 208, 'Relatos metafísicos que exploran el tiempo, la memoria y el infinito.'],
    ['978-0525433477', 'La casa de los espíritus', 'cat-01', ['aut-03'], 'Plaza & Janés', 1982, 496, 'Saga familiar que recorre un siglo de historia social y política latinoamericana.'],
    ['978-0132350884', 'Código Limpio', 'cat-02', ['aut-04'], 'Prentice Hall', 2008, 464, 'Manual práctico de artesanía de software ágil para escribir código mantenible.'],
    ['978-0134494166', 'Arquitectura Limpia', 'cat-02', ['aut-04'], 'Prentice Hall', 2017, 432, 'Principios de diseño modular, separación de capas y límites arquitectónicos.'],
    ['978-1449373320', 'Diseño de Aplicaciones Intensivas en Datos', 'cat-02', ['aut-05', 'aut-04'], 'OReilly Media', 2017, 616, 'Guía profunda sobre confiabilidad, escalabilidad y consistencia en bases de datos.'],
    ['978-0201633610', 'Patrones de Diseño', 'cat-02', ['aut-13', 'aut-05'], 'Addison-Wesley', 1994, 395, 'Catálogo clásico de 23 patrones reutilizables para software orientado a objetos.'],
    ['978-0345539434', 'Cosmos', 'cat-03', ['aut-06'], 'Planeta', 1980, 384, 'Recorrido apasionante por el origen del universo, la ciencia y la astronomía.'],
    ['978-0553380163', 'Breve historia del tiempo', 'cat-03', ['aut-15'], 'Crítica', 1988, 256, 'Introducción accesible a los agujeros negros, el Big Bang y la relatividad.'],
    ['978-0062316097', 'Sapiens: De animales a dioses', 'cat-04', ['aut-07'], 'Debate', 2014, 496, 'Breve historia de la humanidad desde la revolución cognitiva hasta el siglo XXI.'],
    ['978-0062464316', 'Homo Deus', 'cat-04', ['aut-07'], 'Debate', 2016, 488, 'Análisis prospectivo sobre los retos futuros de la humanidad y la tecnología.'],
    ['978-0374533557', 'Pensar rápido, pensar despacio', 'cat-08', ['aut-08'], 'Debate', 2011, 672, 'Estudio sobre los dos sistemas que modelan el juicio y la toma de decisiones.'],
    ['978-0674060289', 'Crear capacidades', 'cat-05', ['aut-09'], 'Paidós', 2011, 272, 'Propuesta ética y política centrada en el desarrollo humano y la justicia.'],
    ['978-9682315893', 'Pedagogía del oprimido', 'cat-10', ['aut-10'], 'Siglo XXI', 1970, 256, 'Obra fundacional sobre educación crítica, diálogo y transformación social.'],
    ['978-0465050659', 'El diseño de los objetos cotidianos', 'cat-07', ['aut-11'], 'Capitán Swing', 2013, 368, 'Principios esenciales de usabilidad, accesibilidad y diseño centrado en humanos.'],
    ['978-0674430006', 'El capital en el siglo XXI', 'cat-06', ['aut-12'], 'Fondo de Cultura Económica', 2013, 664, 'Investigación histórica sobre acumulación de riqueza y crecimiento económico.'],
    ['978-0156701532', 'Los orígenes del totalitarismo', 'cat-09', ['aut-14'], 'Alianza Editorial', 1951, 720, 'Análisis político e histórico fundamental sobre los regímenes totalitarios.'],
    ['978-0226025988', 'La condición humana', 'cat-05', ['aut-14'], 'Paidós', 1958, 368, 'Reflexión filosófica sobre labor, trabajo y acción en la esfera pública.'],
    ['978-0307387264', 'Crónica de una muerte anunciada', 'cat-01', ['aut-01'], 'Debolsillo', 1981, 156, 'Novela corta basada en hechos reales narrada como reconstrucción periodística.'],
    ['978-0307475466', 'El coronel no tiene quien le escriba', 'cat-01', ['aut-01'], 'Debolsillo', 1961, 112, 'Retrato magistral de la dignidad y la espera persistente.'],
    ['978-8420633138', 'El libro de arena', 'cat-01', ['aut-02'], 'Alianza Editorial', 1975, 160, 'Relatos tardíos de Borges en torno a libros imposibles y paradojas.'],
    ['978-0525433484', 'Paula', 'cat-01', ['aut-03'], 'Plaza & Janés', 1994, 416, 'Memorias íntimas escritas como carta y crónica familiar.'],
    ['978-0525565031', 'Largo pétalo de mar', 'cat-01', ['aut-03'], 'Plaza & Janés', 2019, 384, 'Novela histórica sobre el exilio y el barco Winnipeg rumbo a Chile.'],
    ['978-0137081073', 'El programador limpio', 'cat-02', ['aut-04'], 'Anaya Multimedia', 2011, 256, 'Código de conducta profesional para desarrolladores de software.'],
    ['978-0135974445', 'Desarrollo Ágil Limpio', 'cat-02', ['aut-04'], 'Anaya Multimedia', 2019, 240, 'Retorno a los principios fundamentales de la ingeniería ágil.'],
    ['978-1492081357', 'Ingeniería de Sistemas Distribuidos Modernos', 'cat-02', ['aut-05'], 'OReilly Media', 2022, 410, 'Replicación, particionado, consensos y tolerancia a fallos en producción.'],
    ['978-0201633627', 'Arquitectura Orientada a Objetos en Práctica', 'cat-02', ['aut-13'], 'Addison-Wesley', 2005, 350, 'Aplicación práctica de composición, interfaces y desacoplamiento.'],
    ['978-0345409461', 'El mundo y sus demonios', 'cat-03', ['aut-06'], 'Planeta', 1995, 496, 'Defensa rigurosa del método científico y el pensamiento crítico.'],
    ['978-0345376596', 'Un punto azul pálido', 'cat-03', ['aut-06'], 'Planeta', 1994, 432, 'Visión humanista del futuro de la exploración espacial.'],
    ['978-0553802023', 'El universo en una cáscara de nuez', 'cat-03', ['aut-15'], 'Crítica', 2001, 224, 'Avances de la física teórica ilustrados con claridad conceptual.'],
    ['978-0553385953', 'El gran diseño', 'cat-03', ['aut-15'], 'Crítica', 2010, 240, 'Exploración de la teoría M y las leyes fundamentales del cosmos.'],
    ['978-0525512172', '21 lecciones para el siglo XXI', 'cat-04', ['aut-07'], 'Debate', 2018, 400, 'Reflexiones contemporáneas sobre tecnología, política y educación.'],
    ['978-0593734223', 'Nexus: Redes de información', 'cat-04', ['aut-07'], 'Debate', 2024, 528, 'Historia de las redes de información desde la imprenta hasta la IA.'],
    ['978-0316451406', 'Ruido: Un fallo en el juicio humano', 'cat-08', ['aut-08'], 'Debate', 2021, 464, 'Análisis empírico de la variabilidad en las decisiones profesionales.'],
    ['978-0521284141', 'Juicio bajo incertidumbre', 'cat-08', ['aut-08'], 'Cambridge Press', 1982, 555, 'Compendio fundacional sobre heurísticas y sesgos cognitivos.'],
    ['978-0691140643', 'Sin fines de lucro', 'cat-10', ['aut-09'], 'Katz Editores', 2010, 208, 'Por qué la democracia necesita de las humanidades y el pensamiento crítico.'],
    ['978-0521803793', 'Paisajes del pensamiento', 'cat-05', ['aut-09'], 'Paidós', 2001, 752, 'Teoría filosófica sobre la inteligencia de las emociones.'],
    ['978-9682321283', 'Pedagogía de la autonomía', 'cat-10', ['aut-10'], 'Siglo XXI', 1996, 144, 'Saberes necesarios para la práctica educativa ética y rigurosa.'],
    ['978-9682318542', 'Pedagogía de la esperanza', 'cat-10', ['aut-10'], 'Siglo XXI', 1992, 232, 'Reencuentro reflexivo con las propuestas educativas de Paulo Freire.'],
    ['978-0465051366', 'Diseño emocional', 'cat-07', ['aut-11'], 'Paidós', 2004, 288, 'Cómo la estética y la emoción fortalecen la experiencia de usuario.'],
    ['978-0262044578', 'Diseño para un mundo mejor', 'cat-07', ['aut-11'], 'MIT Press', 2023, 336, 'Enfoque sistémico del diseño centrado en la humanidad y sostenibilidad.'],
    ['978-0674980822', 'Capital e ideología', 'cat-06', ['aut-12'], 'Deusto', 2019, 1248, 'Historia comparada de los regímenes de desigualdad y fiscalidad.'],
    ['978-0674275881', 'Una breve historia de la igualdad', 'cat-06', ['aut-12'], 'Deusto', 2021, 304, 'Síntesis accesible sobre progreso socioeconómico y políticas públicas.'],
    ['978-0143039884', 'Eichmann en Jerusalén', 'cat-09', ['aut-14'], 'Debolsillo', 1963, 448, 'Estudio jurídico y filosófico sobre responsabilidad moral y burocracia.'],
    ['978-0143039907', 'Sobre la revolución', 'cat-09', ['aut-14'], 'Alianza Editorial', 1963, 384, 'Análisis constitucional comparado de las revoluciones modernas.'],
    ['978-0136886099', 'Principios SOLID y Pruebas Automatizadas', 'cat-02', ['aut-04', 'aut-13'], 'Prentice Hall', 2021, 320, 'Diseño modular verificable mediante pruebas unitarias e integración.'],
    ['978-0525433491', 'Inés del alma mía', 'cat-01', ['aut-03'], 'Plaza & Janés', 2006, 368, 'Novela histórica ambientada en el siglo XVI en América del Sur.'],
    ['978-0553380170', 'Breves respuestas a las grandes preguntas', 'cat-03', ['aut-15'], 'Crítica', 2018, 256, 'Ensayos póstumos sobre ciencia, tecnología y destino de la humanidad.'],
  ];

  const books: Book[] = rawBooks.map((item, idx) => ({
    id: `bk-${String(idx + 1).padStart(3, '0')}`,
    isbn: item[0],
    title: item[1],
    subtitle: null,
    categoryId: item[2],
    authorIds: item[3],
    publisher: item[4],
    publicationYear: item[5],
    language: 'Español',
    pages: item[6],
    edition: 'Edición de Biblioteca',
    description: item[7],
    coverUrl: null,
    createdAt: daysOffsetIso(-(60 - idx)),
    updatedAt: ts,
  }));

  // 75 Ejemplares
  const copies: Copy[] = Array.from({ length: 75 }, (_, i) => {
    const n = i + 1;
    const bookIndex = i % 50;
    const book = books[bookIndex]!;
    let status: Copy['status'] = 'DISPONIBLE';
    if (n === 1 || n === 6 || n === 7 || n === 14) status = 'PRESTADO';
    if (n === 61 || n === 62) status = 'MANTENIMIENTO';
    if (n === 63) status = 'PERDIDO';

    const room = String.fromCharCode(65 + (i % 4));
    const shelf = (i % 12) + 1;

    return {
      id: `cp-${String(n).padStart(3, '0')}`,
      bookId: book.id,
      code: `BT-${String(n).padStart(5, '0')}`,
      status,
      location: `Sala ${room} - Estante ${shelf}`,
      acquisitionDate: dateOnlyOffset(-((n * 5) % 300)),
      notes: 'Ejemplar inventariado (datos de demostración)',
      createdAt: ts,
      updatedAt: ts,
    };
  });

  // 20 Lectores de demostración
  const readerNames = [
    'Ana Lucía Paredes', 'Carlos Andrés Molina', 'María Fernanda Rojas', 'Diego Sebastián Vera',
    'Valeria Nicole Mendoza', 'Jorge Luis Castro', 'Sofía Alejandra Ortiz', 'Mateo Gabriel Herrera',
    'Camila Estefanía Silva', 'Sebastián David Navarro', 'Paula Andrea Jiménez', 'Andrés Felipe Salazar',
    'Gabriela Isabel Torres', 'Fernando José Delgado', 'Lucía Belén Guerrero', 'Daniel Alejandro Ruiz',
    'Isabela Cristina Vargas', 'Ricardo Javier León', 'Natalia Sofía Cárdenas', 'Esteban Mauricio Paz',
  ];

  const readers: Reader[] = readerNames.map((fullName, idx) => {
    const num = idx + 1;
    const slugEmail = fullName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(' ')
      .filter(Boolean);
    const email = `${slugEmail[0]}.${slugEmail[slugEmail.length - 1]}@demo.bibliotech.local`;
    const isSuspended = num >= 19;
    return {
      id: `rdr-${String(num).padStart(3, '0')}`,
      profileId: num === 1 ? 'usr-lector-001' : null,
      documentId: `172000${String(num).padStart(4, '0')}`,
      fullName,
      email: num === 1 ? 'ana.paredes@demo.bibliotech.local' : email,
      phone: `099100${String(num).padStart(4, '0')}`,
      address: `Av. Principal #${100 + num * 12}, Sector Norte`,
      status: isSuspended ? 'SUSPENDIDO' : 'ACTIVO',
      suspensionReason: isSuspended ? 'Mora acumulada superior a 15 días (dato demo)' : null,
      registeredAt: daysOffsetIso(-(150 - num * 6)),
      createdAt: daysOffsetIso(-(150 - num * 6)),
      updatedAt: ts,
    };
  });

  // Préstamos de demostración (activos, atrasados y devueltos en los últimos meses)
  const loans: Loan[] = [
    {
      id: 'ln-001',
      loanCode: 'PR-DEMO-0001',
      readerId: 'rdr-001',
      staffProfileId: 'usr-biblio-001',
      copyId: 'cp-001',
      conditionOnLoan: 'Excelente',
      conditionOnReturn: null,
      loanDate: daysOffsetIso(-4),
      dueDate: daysOffsetIso(10),
      returnedAt: null,
      status: 'ACTIVO',
      renewalCount: 0,
      notes: 'Préstamo activo vigente',
      renewals: [],
      createdAt: daysOffsetIso(-4),
      updatedAt: ts,
    },
    {
      id: 'ln-002',
      loanCode: 'PR-DEMO-0002',
      readerId: 'rdr-002',
      staffProfileId: 'usr-biblio-001',
      copyId: 'cp-006',
      conditionOnLoan: 'Bueno',
      conditionOnReturn: null,
      loanDate: daysOffsetIso(-20),
      dueDate: daysOffsetIso(-6),
      returnedAt: null,
      status: 'ATRASADO',
      renewalCount: 0,
      notes: 'Préstamo vencido para demostración de cálculo de multa',
      renewals: [],
      createdAt: daysOffsetIso(-20),
      updatedAt: ts,
    },
    {
      id: 'ln-003',
      loanCode: 'PR-DEMO-0003',
      readerId: 'rdr-003',
      staffProfileId: 'usr-biblio-001',
      copyId: 'cp-007',
      conditionOnLoan: 'Bueno',
      conditionOnReturn: null,
      loanDate: daysOffsetIso(-3),
      dueDate: daysOffsetIso(11),
      returnedAt: null,
      status: 'ACTIVO',
      renewalCount: 0,
      notes: 'Préstamo universitario',
      renewals: [],
      createdAt: daysOffsetIso(-3),
      updatedAt: ts,
    },
    {
      id: 'ln-004',
      loanCode: 'PR-DEMO-0004',
      readerId: 'rdr-004',
      staffProfileId: 'usr-biblio-001',
      copyId: 'cp-014',
      conditionOnLoan: 'Bueno',
      conditionOnReturn: null,
      loanDate: daysOffsetIso(-5),
      dueDate: daysOffsetIso(9),
      returnedAt: null,
      status: 'ACTIVO',
      renewalCount: 1,
      notes: 'Préstamo con una renovación previa',
      renewals: [
        {
          id: 'rn-001',
          loanId: 'ln-004',
          previousDueDate: daysOffsetIso(2),
          newDueDate: daysOffsetIso(9),
          renewedBy: 'usr-biblio-001',
          reason: 'Solicitud de extensión para tesis',
          renewedAt: daysOffsetIso(-1),
        },
      ],
      createdAt: daysOffsetIso(-5),
      updatedAt: ts,
    },
    {
      id: 'ln-005',
      loanCode: 'PR-DEMO-0005',
      readerId: 'rdr-005',
      staffProfileId: 'usr-biblio-001',
      copyId: 'cp-010',
      conditionOnLoan: 'Bueno',
      conditionOnReturn: 'Bueno',
      loanDate: daysOffsetIso(-40),
      dueDate: daysOffsetIso(-26),
      returnedAt: daysOffsetIso(-28),
      status: 'DEVUELTO',
      renewalCount: 0,
      notes: 'Devuelto a tiempo',
      renewals: [],
      createdAt: daysOffsetIso(-40),
      updatedAt: daysOffsetIso(-28),
    },
    {
      id: 'ln-006',
      loanCode: 'PR-DEMO-0006',
      readerId: 'rdr-006',
      staffProfileId: 'usr-biblio-001',
      copyId: 'cp-012',
      conditionOnLoan: 'Bueno',
      conditionOnReturn: 'Bueno',
      loanDate: daysOffsetIso(-32),
      dueDate: daysOffsetIso(-18),
      returnedAt: daysOffsetIso(-14),
      status: 'DEVUELTO',
      renewalCount: 0,
      notes: 'Devuelto con 4 días de retraso',
      renewals: [],
      createdAt: daysOffsetIso(-32),
      updatedAt: daysOffsetIso(-14),
    },
    {
      id: 'ln-007',
      loanCode: 'PR-DEMO-0007',
      readerId: 'rdr-007',
      staffProfileId: 'usr-admin-001',
      copyId: 'cp-008',
      conditionOnLoan: 'Excelente',
      conditionOnReturn: 'Excelente',
      loanDate: daysOffsetIso(-68),
      dueDate: daysOffsetIso(-54),
      returnedAt: daysOffsetIso(-56),
      status: 'DEVUELTO',
      renewalCount: 0,
      notes: 'Devuelto a tiempo',
      renewals: [],
      createdAt: daysOffsetIso(-68),
      updatedAt: daysOffsetIso(-56),
    },
    {
      id: 'ln-008',
      loanCode: 'PR-DEMO-0008',
      readerId: 'rdr-008',
      staffProfileId: 'usr-admin-001',
      copyId: 'cp-011',
      conditionOnLoan: 'Bueno',
      conditionOnReturn: 'Bueno',
      loanDate: daysOffsetIso(-95),
      dueDate: daysOffsetIso(-81),
      returnedAt: daysOffsetIso(-83),
      status: 'DEVUELTO',
      renewalCount: 0,
      notes: 'Devuelto a tiempo',
      renewals: [],
      createdAt: daysOffsetIso(-95),
      updatedAt: daysOffsetIso(-83),
    },
  ];

  // Reservas de demostración
  const reservations: Reservation[] = [
    {
      id: 'res-001',
      reservationCode: 'RES-DEMO-0001',
      readerId: 'rdr-005',
      bookId: 'bk-006',
      assignedCopyId: null,
      status: 'PENDIENTE',
      queuePosition: 1,
      reservedAt: daysOffsetIso(-2),
      expiresAt: null,
      notifiedAt: null,
      completedAt: null,
      cancelledAt: null,
      notes: 'En cola para Código Limpio',
      createdAt: daysOffsetIso(-2),
      updatedAt: ts,
    },
    {
      id: 'res-002',
      reservationCode: 'RES-DEMO-0002',
      readerId: 'rdr-001',
      bookId: 'bk-010',
      assignedCopyId: null,
      status: 'PENDIENTE',
      queuePosition: 1,
      reservedAt: daysOffsetIso(-1),
      expiresAt: null,
      notifiedAt: null,
      completedAt: null,
      cancelledAt: null,
      notes: 'Reserva del lector demo',
      createdAt: daysOffsetIso(-1),
      updatedAt: ts,
    },
  ];

  // Multas y Pagos administrativos de demostración
  const fines: Fine[] = [
    {
      id: 'fn-001',
      loanId: 'ln-006',
      readerId: 'rdr-006',
      daysOverdue: 4,
      dailyRate: 1.5,
      amount: 6.0,
      paidAmount: 0.0,
      balance: 6.0,
      status: 'PENDIENTE',
      reason: 'Retraso de 4 días en devolución del préstamo PR-DEMO-0006',
      issuedAt: daysOffsetIso(-14),
      paidAt: null,
      createdAt: daysOffsetIso(-14),
      updatedAt: daysOffsetIso(-14),
    },
    {
      id: 'fn-002',
      loanId: 'ln-007',
      readerId: 'rdr-007',
      daysOverdue: 2,
      dailyRate: 1.5,
      amount: 3.0,
      paidAmount: 3.0,
      balance: 0.0,
      status: 'PAGADA',
      reason: 'Retraso de 2 días en devolución (histórico pagado)',
      issuedAt: daysOffsetIso(-56),
      paidAt: daysOffsetIso(-55),
      createdAt: daysOffsetIso(-56),
      updatedAt: daysOffsetIso(-55),
    },
  ];

  const payments: Payment[] = [
    {
      id: 'pay-001',
      receiptNumber: 'COMP-DEMO-0001',
      fineId: 'fn-002',
      readerId: 'rdr-007',
      recordedBy: 'usr-biblio-001',
      recordedByName: 'Marco Polo (Bibliotecario)',
      amount: 3.0,
      paymentMethod: 'EFECTIVO',
      referenceNote: 'Pago en ventanilla central',
      paidAt: daysOffsetIso(-55),
      createdAt: daysOffsetIso(-55),
    },
  ];

  const notifications: Notification[] = [
    {
      id: 'not-001',
      readerId: 'rdr-001',
      profileId: 'usr-lector-001',
      type: 'SISTEMA',
      title: 'Bienvenido al Portal Digital BiblioTech',
      message: 'Puedes explorar los 50 títulos del catálogo, consultar disponibilidad y gestionar tus reservas.',
      isRead: false,
      createdAt: daysOffsetIso(-1),
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'aud-001',
      actorProfileId: 'usr-admin-001',
      actorEmail: 'admin@bibliotech.edu',
      actorRole: 'ADMINISTRADOR',
      action: 'DEMO_SEED_INITIALIZED',
      entityType: 'system',
      entityId: null,
      summary: 'Conjunto reproducible de datos de demostración inicializado (50 libros, 15 autores, 10 categorías, 75 ejemplares, 20 lectores).',
      metadata: { books: 50, authors: 15, categories: 10, copies: 75, readers: 20 },
      createdAt: ts,
    },
  ];

  return {
    version: 1,
    users,
    categories,
    authors,
    books,
    copies,
    readers,
    loans,
    reservations,
    fines,
    payments,
    notifications,
    auditLogs,
    settings,
    passwordResetRequests: [],
  };
}
