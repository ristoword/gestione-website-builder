/**
 * Testi di partenza per tipo di attività. Sono bozze da personalizzare:
 * le recensioni e i nomi sono volutamente segnaposto, non dati inventati.
 */

const it = (value) => ({ it: value });
const card = (icon, title, description) => ({ icon, title: it(title), description: it(description) });
const dish = (name, price, description = '') => ({ name: it(name), price, description: it(description) });
const group = (name, items) => ({ name: it(name), items });
const link = (label, href) => ({ label: it(label), href });

const PROFILES = {
  generico: {
    hero: ['La tua attività, raccontata bene', 'Qualità, cura e persone che conoscono il loro mestiere.', 'Contattaci', '#contact'],
    about: 'Racconta chi sei: da quanto tempo lavori, cosa ti distingue e perché i clienti tornano da te.',
    features: [card('✨', 'Qualità', 'Curiamo ogni dettaglio del nostro lavoro.'), card('🤝', 'Fiducia', 'Rapporto diretto e trasparente con ogni cliente.'), card('⚡', 'Rapidità', 'Rispondiamo in tempi brevi, senza giri di parole.')]
  },
  pizzeria: {
    hero: ['La pizza come si deve', 'Impasto a lunga lievitazione, ingredienti scelti, forno rovente.', 'Vedi il menu', '#menu'],
    about: 'Impastiamo ogni giorno e lasciamo al tempo il suo lavoro. Racconta qui la storia del tuo forno e della tua famiglia.',
    features: [card('🌾', 'Lunga lievitazione', 'Un impasto leggero e digeribile.'), card('🍅', 'Ingredienti scelti', 'Pomodoro, fior di latte e prodotti di stagione.'), card('🔥', 'Cottura al forno', 'Temperatura alta, cottura breve, cornicione fragrante.')],
    menu: [group('Classiche', [dish('Margherita', '€ 7,00', 'Pomodoro, fior di latte, basilico'), dish('Marinara', '€ 6,00', 'Pomodoro, aglio, origano, olio extravergine'), dish('Diavola', '€ 8,50', 'Pomodoro, fior di latte, salame piccante')]), group('Speciali', [dish('Bufalina', '€ 10,00', 'Mozzarella di bufala, pomodorini, basilico'), dish('Ortolana', '€ 9,00', 'Verdure di stagione grigliate')])]
  },
  trattoria: {
    hero: ['Cucina di casa, ogni giorno', 'Ricette della tradizione, porzioni generose, tavole che invitano a restare.', 'Prenota un tavolo', '#booking'],
    about: 'La nostra è una cucina semplice e sincera. Racconta le ricette di famiglia e i produttori del territorio.',
    features: [card('🍝', 'Pasta fatta in casa', 'Tirata a mano come una volta.'), card('🥕', 'Stagionalità', 'Il menu segue quello che offre il mercato.'), card('🍷', 'Vini del territorio', 'Una selezione di cantine locali.')],
    menu: [group('Primi', [dish('Tagliatelle al ragù', '€ 11,00'), dish('Ravioli ricotta e spinaci', '€ 12,00')]), group('Secondi', [dish('Brasato al vino rosso', '€ 15,00'), dish('Arrosto con patate', '€ 14,00')])]
  },
  'ristorante-classico': {
    hero: ['Il piacere della tavola', 'Materie prime eccellenti e un servizio attento, per ogni occasione.', 'Prenota un tavolo', '#booking'],
    about: 'Presenta lo chef, la filosofia di cucina e l’atmosfera della sala.',
    features: [card('👨‍🍳', 'Cucina d’autore', 'Tradizione interpretata con tecnica.'), card('🐟', 'Materia prima', 'Fornitori selezionati, consegne quotidiane.'), card('🥂', 'Cantina', 'Etichette scelte per accompagnare ogni piatto.')],
    menu: [group('Antipasti', [dish('Tartare di manzo', '€ 16,00'), dish('Capesante scottate', '€ 18,00')]), group('Primi', [dish('Risotto allo zafferano', '€ 17,00')]), group('Secondi', [dish('Filetto al pepe verde', '€ 26,00'), dish('Branzino al forno', '€ 24,00')])]
  },
  'bar-enoteca': {
    hero: ['Un calice, una storia', 'Caffè al mattino, vini e taglieri la sera.', 'Vieni a trovarci', '#contact'],
    about: 'Racconta la tua selezione di vini e i momenti della giornata nel tuo locale.',
    features: [card('☕', 'Colazioni', 'Caffè di qualità e dolci freschi.'), card('🍷', 'Vini al calice', 'La selezione cambia ogni settimana.'), card('🧀', 'Taglieri', 'Salumi e formaggi di piccoli produttori.')],
    menu: [group('Vini al calice', [dish('Bianco del giorno', '€ 5,00'), dish('Rosso del giorno', '€ 5,00'), dish('Bollicine', '€ 6,00')]), group('Da condividere', [dish('Tagliere misto', '€ 16,00'), dish('Bruschette', '€ 8,00')])]
  },
  gelateria: {
    hero: ['Gelato artigianale, fatto oggi', 'Latte fresco, frutta vera e niente fretta.', 'I nostri gusti', '#menu'],
    about: 'Spiega come produci il gelato, quali ingredienti usi e quali gusti ti rendono unico.',
    features: [card('🍦', 'Produzione quotidiana', 'Mantecato ogni mattina.'), card('🍓', 'Frutta di stagione', 'I sorbetti seguono il calendario.'), card('🌱', 'Opzioni vegane', 'Gusti senza latte sempre disponibili.')],
    menu: [group('Coni e coppette', [dish('Piccolo (2 gusti)', '€ 2,80'), dish('Medio (3 gusti)', '€ 3,50'), dish('Grande (4 gusti)', '€ 4,50')])]
  },
  'asporto-delivery': {
    hero: ['Ordina, al resto pensiamo noi', 'Cucina espressa da asporto e consegna a domicilio.', 'Ordina ora', '#contact'],
    about: 'Indica le zone di consegna, i tempi medi e come ordinare.',
    features: [card('🛵', 'Consegna rapida', 'Il tuo ordine caldo in breve tempo.'), card('🥡', 'Asporto', 'Ordina e ritira quando vuoi.'), card('📱', 'Ordini semplici', 'Telefono o WhatsApp.')],
    menu: [group('I più richiesti', [dish('Menu pranzo', '€ 10,00'), dish('Menu famiglia', '€ 32,00')])]
  },
  'bed-and-breakfast': {
    hero: ['Sentiti a casa', 'Camere accoglienti e una colazione da ricordare.', 'Verifica disponibilità', '#booking'],
    about: 'Descrivi la casa, il quartiere e cosa si raggiunge a piedi.',
    features: [card('🛏️', 'Camere curate', 'Comfort e tranquillità.'), card('🥐', 'Colazione inclusa', 'Prodotti freschi ogni mattina.'), card('📶', 'Wi‑Fi', 'Connessione in tutta la struttura.')],
    services: [card('🛏️', 'Camera doppia', 'Letto matrimoniale e bagno privato.'), card('👨‍👩‍👧', 'Camera familiare', 'Spazio per quattro persone.')]
  },
  'hotel-boutique': {
    hero: ['Un soggiorno su misura', 'Design, silenzio e servizio discreto nel cuore della città.', 'Prenota la camera', '#booking'],
    about: 'Racconta l’edificio, lo stile degli interni e l’esperienza che offri agli ospiti.',
    features: [card('🛎️', 'Reception attenta', 'Consigli e assistenza durante tutto il soggiorno.'), card('🍳', 'Colazione gourmet', 'Buffet dolce e salato.'), card('📍', 'Posizione centrale', 'Tutto a pochi minuti.')],
    services: [card('✨', 'Suite', 'Ampia metratura e vista.'), card('🛏️', 'Camera superior', 'Comfort e materiali naturali.'), card('🛁', 'Camera deluxe', 'Bagno con vasca.')]
  },
  'spa-wellness': {
    hero: ['Rallenta. Respira.', 'Trattamenti e percorsi benessere per ritrovare equilibrio.', 'Prenota un trattamento', '#booking'],
    about: 'Presenta il centro, le professionalità e i prodotti che utilizzi.',
    features: [card('💆', 'Massaggi', 'Rilassanti, decontratturanti, su misura.'), card('🧖', 'Percorso spa', 'Sauna, bagno turco, area relax.'), card('🌿', 'Prodotti naturali', 'Selezionati con attenzione.')],
    services: [card('💆', 'Massaggio rilassante', '50 minuti di puro benessere.'), card('✨', 'Trattamento viso', 'Pulizia e idratazione profonda.'), card('🧖', 'Percorso coppia', 'Spa privata per due.')]
  },
  catering: {
    hero: ['I tuoi eventi, il nostro menu', 'Catering per matrimoni, aziende e feste private.', 'Richiedi un preventivo', '#contact'],
    about: 'Racconta il tipo di eventi che curi, quante persone servi e le zone coperte.',
    features: [card('💍', 'Matrimoni', 'Menu costruiti con gli sposi.'), card('🏢', 'Eventi aziendali', 'Coffee break, pranzi e cene.'), card('🎉', 'Feste private', 'Dal buffet al servizio al tavolo.')],
    services: [card('🥗', 'Buffet', 'Ricco e scenografico.'), card('🍽️', 'Servizio al tavolo', 'Personale di sala qualificato.'), card('👨‍🍳', 'Show cooking', 'Lo chef cucina davanti agli ospiti.')]
  },
  professionista: {
    hero: ['Competenza al tuo servizio', 'Consulenza chiara, tempi certi, risultati concreti.', 'Fissa un appuntamento', '#contact'],
    about: 'Presenta il tuo percorso, le specializzazioni e il modo in cui lavori.',
    features: [card('🎯', 'Metodo', 'Analisi, proposta e verifica dei risultati.'), card('🔒', 'Riservatezza', 'Le tue informazioni restano protette.'), card('📅', 'Puntualità', 'Scadenze concordate e rispettate.')],
    services: [card('📋', 'Consulenza', 'Un primo incontro per capire le esigenze.'), card('🛠️', 'Progetto', 'Soluzione costruita sul tuo caso.'), card('📈', 'Assistenza', 'Ti seguiamo anche dopo.')]
  }
};

const EATERIES = new Set(['pizzeria', 'trattoria', 'ristorante-classico', 'bar-enoteca', 'gelateria', 'asporto-delivery']);

/** Contenuto iniziale di una sezione per il profilo scelto (null = usa il predefinito). */
function presetContent(type, profileKey, siteName) {
  const key = PROFILES[profileKey] ? profileKey : 'generico';
  const p = PROFILES[key];
  const eatery = EATERIES.has(key);
  const [title, subtitle, ctaLabel, ctaHref] = p.hero;
  const bookLabel = eatery ? 'Prenota' : 'Contattaci';

  switch (type) {
    case 'header':
      return { siteName: it(siteName || ''), sticky: true, cta: link(bookLabel, eatery ? '#booking' : '#contact') };
    case 'hero':
      return { heading: it(title), subheading: it(subtitle), cta: link(ctaLabel, ctaHref), mediaId: null };
    case 'about':
      return { heading: it('Chi siamo'), body: it(p.about), mediaId: null };
    case 'features':
      return { heading: it('Perché sceglierci'), items: p.features };
    case 'services':
      return { heading: it('I nostri servizi'), items: p.services || p.features };
    case 'menu':
      return { heading: it('Il menu'), source: 'manual', groups: p.menu || [group('Proposte', [dish('Nome del piatto', '€ 0,00', 'Descrizione')])] };
    case 'testimonials':
      return { heading: it('Dicono di noi'), items: [1, 2, 3].map(() => ({ quote: it('Incolla qui la recensione vera di un cliente.'), author: 'Nome del cliente', role: '' })) };
    case 'faq':
      return {
        heading: it('Domande frequenti'),
        items: [
          { question: it('Come posso prenotare?'), answer: it('Spiega qui come prenotare: telefono, WhatsApp o modulo di contatto.') },
          { question: it('Quali sono gli orari?'), answer: it('Indica giorni e orari di apertura.') },
          { question: it('Dove si parcheggia?'), answer: it('Indica il parcheggio più vicino.') }
        ]
      };
    case 'pricing':
      return {
        heading: it('Prezzi'),
        items: [['Base', '€ 49', false], ['Completo', '€ 89', true], ['Premium', '€ 149', false]].map(([name, price, highlighted]) => ({
          name: it(name), price, period: '', highlighted, features: [it('Prima caratteristica'), it('Seconda caratteristica')], cta: link('Richiedi', '#contact')
        }))
      };
    case 'team':
      return { heading: it('Il team'), members: ['Titolare', 'Responsabile', 'Collaboratore'].map((role) => ({ name: 'Nome Cognome', role: it(role), bio: it('Due righe su questa persona.') })) };
    case 'events':
      return { heading: it('Prossimi eventi'), source: 'manual', items: [{ title: it('Titolo dell’evento'), date: '', place: it(''), description: it('Descrivi l’appuntamento.') }] };
    case 'blog':
      return { heading: it('Notizie'), source: 'manual', layout: 'grid', items: [{ title: it('Il primo articolo'), date: '', excerpt: it('Una breve introduzione.'), body: it('') }] };
    case 'cta':
      return { heading: it('Ti aspettiamo'), body: it('Scrivici o chiamaci: rispondiamo volentieri.'), cta: link('Contattaci', '#contact') };
    case 'booking':
      return { heading: it(eatery ? 'Prenota un tavolo' : 'Prenota'), body: it('Scegli il modo più comodo per prenotare.'), source: 'manual', provider: '', embedUrl: '', cta: link('Prenota ora', '#booking') };
    case 'contact':
      return { heading: it('Contatti'), email: '', phone: '', address: it(''), formId: null, showForm: true };
    default:
      return null;
  }
}

module.exports = { presetContent, PROFILES };
