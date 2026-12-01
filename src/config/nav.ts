import hardware from '../data/hardware.json';

export type NavLink = { label: string; href: string; description?: string; children?: NavLink[] };
export type NavItem = { label: string; href: string; columns?: { title: string; href?: string; links: NavLink[] }[]; feature?: { title: string; text: string; href: string; image: string } };

/** Hardware categories with their legacy deep-link anchors, in legacy menu order. */
const MENU_ORDER = ['doors', 'cabinet-hardware', 'door-accessories', 'deadbolts-and-levers', 'bathroom-accessories', 'outdoor', 'miscellaneous'];
export const hardwareMenu: NavLink[] = MENU_ORDER.map((slug) => {
  const c = hardware.categories.find((x) => x.slug === slug)!;
  return {
    label: c.navLabel,
    href: c.path,
    children: c.sections.map((s) => ({ label: s.title, href: `${c.path}#${s.id}` })),
  };
});

export const primaryNav: NavItem[] = [
  {
    label: 'About',
    href: '/home/about/',
    columns: [
      {
        title: 'Company',
        links: [
          { label: 'Company Overview', href: '/home/about/', description: 'Since 1987, the hardware specialists' },
          { label: 'Careers', href: '/careers/', description: 'Join our team' },
          { label: 'Blog', href: '/blogs/', description: 'Insights, news and expert articles' },
          { label: 'Contact Us', href: '/contact-us/', description: 'Six locations across Canada' },
        ],
      },
    ],
    feature: {
      title: 'Your upper hand in hardware',
      text: 'A family of companies serving homes and buildings since 1987.',
      href: '/home/about/',
      image: '/2026/06/UCSH-showroom.png',
    },
  },
  {
    label: 'Commercial',
    href: '/home/commercial/',
    columns: [
      {
        title: 'Consulting',
        links: [
          { label: 'Hardware Schedules', href: '/home/commercial/hardware-schedules/' },
          { label: 'Security Audits', href: '/home/commercial/security-audits/' },
        ],
      },
      {
        title: 'Industries',
        links: [
          { label: 'Hospitals', href: '/home/commercial/hospitals/' },
          { label: 'Schools', href: '/home/commercial/school/' },
          { label: 'Commercial / Mixed Use', href: '/home/commercial/commercial-mixed-use/' },
          { label: 'Institutional', href: '/home/commercial/institutional/' },
        ],
      },
      {
        title: 'Services',
        links: [
          { label: 'Installation Services', href: '/home/commercial/installation-services/' },
          { label: 'Access Control Services', href: '/home/commercial/access-control-services/' },
          { label: 'Featured Projects', href: '/case_study_category/commercial/' },
        ],
      },
    ],
    feature: {
      title: 'Maple Leaf Square',
      text: 'The first development of its kind in Canada.',
      href: '/case_studies/maple-leaf-square-toronto/',
      image: '/2021/03/Mapel-leaf-square.jpg',
    },
  },
  {
    label: 'Residential',
    href: '/residential-hardware/',
    columns: [
      { title: 'Hardware', href: '/residential-hardware/hardware/', links: [...hardwareMenu, { label: 'Warehouse Sale', href: '/residential-hardware/hardware/warehouse-inventory-sale/' }] },
      {
        title: 'Ideas & Inspiration',
        href: '/residential-hardware/ideas-inspiration/',
        links: [
          { label: 'What’s New', href: '/residential-hardware/ideas-inspiration/' },
          { label: 'Inspiring Interiors', href: '/residential-hardware/ideas-inspiration/#inspiring_interiors', children: [{ label: 'Featured Projects', href: '/case_study_category/inspiring-interiors/' }] },
          { label: 'Choosing a Contractor', href: '/residential-hardware/ideas-inspiration/#choosing_a_contractor', children: [{ label: 'Partner Contractors', href: '/residential-hardware/ideas-inspiration/partner-contractors/' }] },
          { label: 'Choosing a Designer', href: '/residential-hardware/ideas-inspiration/#choosing_a_designer', children: [{ label: 'Partner Designers', href: '/residential-hardware/ideas-inspiration/partner-designers/' }] },
          { label: 'Videos', href: '/residential-hardware/videos/' },
        ],
      },
    ],
  },
  {
    label: 'Security',
    href: '/home/security/',
    columns: [
      {
        title: 'Security',
        links: [
          { label: 'Services', href: '/home/security/services/', description: 'CCTV, consulting, access control, locks' },
          { label: 'Products', href: '/home/security/products/', description: 'Door, security and electronic hardware' },
          { label: 'Industries', href: '/home/security/industries/', description: 'Commercial, institutional, residential' },
          { label: 'Preventative Maintenance', href: '/home/security/preventative-maintenance-programs/', description: 'Fix minor issues before they grow' },
        ],
      },
    ],
    feature: {
      title: 'Toronto’s security experts',
      text: 'Design, installation and maintenance of security systems.',
      href: '/home/security/',
      image: '/2021/02/camera.jpg',
    },
  },
  { label: 'Service', href: '/home/service/' },
  { label: 'Contact Us', href: '/contact-us/' },
];

export const footerNav = {
  about: [
    { label: 'Company Overview', href: '/home/about/' },
    { label: 'Blogs', href: '/blogs/' },
    { label: 'Careers', href: '/careers/' },
    { label: 'Site Map', href: '/sitemap/' },
  ],
  policy: [
    { label: 'Returns Policy', href: '/home/return-policy/' },
    { label: 'Shipping Policy', href: '/home/shipping-policy/' },
    { label: 'Privacy', href: '/home/privacy-policy/' },
    { label: 'Contact', href: '/contact-us/' },
    { label: 'Accessibility', href: '/home/accessibility-policy/' },
  ],
};
