/**
 * Company facts, integrations and site-wide switches.
 * Everything here was carried over from the legacy site (see legacy/site.json).
 */

export const company = {
  name: 'Upper Canada Specialty Hardware',
  legalName: 'Upper Canada Specialty Hardware Limited',
  short: 'UCSH',
  founded: 1987,
  tagline: 'Your upper hand in hardware products, services and solutions',
  emails: { general: 'generalmail@ucsh.com', careers: 'careers@ucsh.com' },
  phone: { display: '905-940-8358', tel: '+19059408358' },
  socials: [
    { name: 'Facebook', href: 'https://www.facebook.com/uppercanadaspecialtyhardware' },
    { name: 'Instagram', href: 'https://www.instagram.com/uppercanadaspecialtyhardware/' },
    { name: 'LinkedIn', href: 'https://www.linkedin.com/company/uppercanadaspecialtyhardware/' },
  ],
  /** The family of companies shown in the footer. */
  family: [
    { name: 'Upper Canada Specialty Hardware Limited', logo: '/2021/02/UCSH-Ltd-Square.png' },
    { name: 'U.C. Access Inc.', logo: '/2021/02/UCAccess-LogoWhite.png' },
    { name: 'Upper Canada Specialty Hardware', logo: '/2021/02/ucsh-logo-02-1.png' },
    { name: 'Lock & Safe', logo: '/2021/02/KM-Logo-CMYKWhite.png' },
    { name: 'Upper Canada Installations', logo: '/2021/02/Upper-Canada-Installation-logoWhite.png' },
  ],
  logo: '/2022/02/ucsh-logo-v1-02d.png',
  favicon: '/2021/03/cropped-fav-270x270.jpg',
} as const;

export type Location = {
  id: string;
  division: string;
  name: string;
  address?: string[];
  phone: string;
  hours?: string[];
  map: string;
  careersName?: string;
};

export const locations: Location[] = [
  {
    id: 'leaside',
    division: 'Leaside Residential Hardware Showroom',
    name: 'Upper Canada Specialty Hardware Showroom',
    careersName: 'Upper Canada Specialty Warehouse Showroom',
    address: ['10 Brentcliffe Road, Unit 15', 'Toronto, Ontario M4G 3Y2'],
    phone: '416-696-8358',
    hours: ['Monday – Friday 8:30AM – 5:00PM', 'Saturday & Sunday Closed'],
    map: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2883.9154287001966!2d-79.36175568450034!3d43.71230657911926!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x89d4ccdfea2af391%3A0x7f039818daf91de7!2sUpper%20Canada%20Specialty%20Hardware!5e0!3m2!1sen!2sca!4v1632156514293!5m2!1sen!2sca',
  },
  {
    id: 'head-office',
    division: 'Commercial Head Office',
    name: 'Upper Canada Specialty Hardware',
    careersName: 'Upper Canada Specialty Hardware Limited (Head Office)',
    address: ['7100 Warden Avenue, Unit #1', 'Markham, Ontario, L3R 8B5'],
    phone: '905-940-8358',
    hours: ['Monday – Thursday 8:30AM – 5:00PM', 'Saturday & Sunday Closed'],
    map: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d23022.293406527137!2d-79.35496141672559!3d43.83952096764905!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x89d4d45796f9a1e1%3A0xf6d8bfa0499f122!2sUpper%20Canada%20Specialty%20Hardware-Commercial%20Div.!5e0!3m2!1sen!2s!4v1614087169695!5m2!1sen!2s',
  },
  {
    id: 'bc',
    division: 'Commercial Sales Office',
    name: 'UC Hardware Inc. (BC, Canada)',
    careersName: 'UC Hardware Inc. (BC, Canada)',
    address: ['1725 Coast Meridian Rd. Unit 1120', 'Port Coquitlam BC V3C 3T7'],
    phone: '(604) 235-2609',
    map: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d1825.778444141255!2d-122.759518182211!3d49.24778014152348!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x5485d5e26cfe0691%3A0x3b8defa9be384f1c!2s1725%20Coast%20Meridian%20Rd%20%231120%2C%20Port%20Coquitlam%2C%20BC%20V3C%203T7!5e0!3m2!1sen!2sca!4v1707142751379!5m2!1sen!2sca',
  },
  {
    id: 'ottawa',
    division: 'Commercial Sales Office',
    name: 'Upper Canada Specialty Hardware (Ottawa)',
    careersName: 'Upper Canada Specialty Hardware Limited (Ottawa)',
    address: ['1140 Morrison Drive, Unit 110', 'Nepean, ON K2H 8S9'],
    phone: '(613) 226-2268',
    map: 'https://maps.google.com/maps?q=1140%20Morrison%20Drive%2C%20Unit%20110%2C%20Nepean%2C%20ON%20K2H%208S9&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
  {
    id: 'barrie',
    division: 'Commercial Sales Office',
    name: 'Upper Canada Specialty Hardware (Barrie office)',
    phone: '(705) 733-3507',
    map: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d91283.4334594342!2d-79.73576185322962!3d44.359117850745704!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x882aa3371ad7206d%3A0x1d2e0f00a84b535a!2sBarrie%2C%20ON%2C%20Canada!5e0!3m2!1sen!2s!4v1617165945592!5m2!1sen!2s',
  },
  {
    id: 'lock-and-safe',
    division: 'Security Division',
    name: 'Lock & Safe',
    address: ['7100 Warden Ave., Unit 3', 'Markham ON L3R 8B5'],
    phone: '(905) 575-9111',
    hours: ['Monday – Friday 8:30AM – 5:00PM', 'Saturday & Sunday Closed'],
    map: 'https://maps.google.com/maps?q=7100%20Warden%20Ave%2C%20Unit%203%2C%20Markham%20ON%20L3R%208B5&t=&z=15&ie=UTF8&iwloc=&output=embed',
  },
];

/** Open positions, grouped by the careersName of a location. The legacy site listed none. */
export type Job = {
  title: string;
  location: string;
  datePosted: string;
  type: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
};
export const jobs: Job[] = [];

/**
 * Third-party integrations. Analytics only load on production hosts so that previews
 * (GitHub Pages, local dev) never pollute the company's reporting. The chat widget and
 * embedded forms are customer-facing features and load everywhere.
 */
export const integrations = {
  productionHosts: ['ucsh.com', 'www.ucsh.com'],
  googleTagManager: ['GTM-KRMNR3JR', 'GTM-M6XX4KQ'],
  googleTags: ['G-V90ZQD31BZ', 'GT-P36CKLNW'],
  metaPixel: '376730028381843',
  chat: {
    loader: 'https://widgets.leadconnectorhq.com/loader.js',
    resourcesUrl: 'https://widgets.leadconnectorhq.com/chat-widget/loader.js',
    widgetId: '699cc4a43303b6dbc3f22c68',
    locationId: 'ZI2Zyc9hGHwrfpUFKcOW',
  },
  /**
   * The LeadConnector form on the contact page, embedded the official way (as the legacy site
   * did): an inline-<formId> iframe plus form_embed.js, which sizes the iframe to the form so
   * there is no inner scrollbar. Its look is set by the custom CSS in docs/leadconnector-form.css,
   * pasted into the form's styles in LeadConnector.
   */
  contactForm: 'https://api.ucsh.ca/widget/form/HV4DlxQKJ0jV32K7zaxt',
  contactFormId: 'HV4DlxQKJ0jV32K7zaxt',
  contactFormName: 'Website Form',
  contactFormEmbedScript: 'https://api.ucsh.ca/js/form_embed.js',
  showroomTour: 'https://my.matterport.com/show/?m=BSvKuQdYTek',
  /** Streams from the legacy media library; the TV segment is not copied into this repository. */
  featuredVideo: {
    title: 'ICO Bathroom Collection with Sandra Nash & Duane Lucas',
    src: 'https://ucsh.com/wp-content/uploads/2021/04/MampM_S21E02_Sandra-Nash-amp-Duane-Lucas_ICO-Bathroom-Collection.mp4',
  },
};

/**
 * Where the site's own forms (product info request, holiday survey) are delivered.
 * Set PUBLIC_FORM_ENDPOINT at build time to a form backend that accepts a multipart POST
 * (a CRM inbound webhook, Formspree, a serverless function). Without one, the forms open
 * a pre-filled email to the general mailbox, so they work on any static host.
 */
export const forms = {
  endpoint: import.meta.env.PUBLIC_FORM_ENDPOINT || '',
  fallbackEmail: company.emails.general,
};

/**
 * Site-wide notice popup (holiday hours and similar). Shown once per visitor per id.
 * The legacy site kept this popup configured but switched off.
 */
export const notice = {
  enabled: false,
  id: 'notice-default',
  title: 'Welcome',
  body: 'This is the popup for special messages like Holiday Hours and notices.',
  link: null as null | { text: string; href: string },
};
