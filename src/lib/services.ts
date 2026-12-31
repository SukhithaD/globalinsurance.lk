export type ServiceId = 'motor' | 'property' | 'engineering' | 'personal' | 'group' | 'liability';
export interface Service { id: ServiceId; name: string; title: string; summary: string; covers: { title: string; text?: string }[] }

// Wording comes from the current Services page.
export const services: Service[] = [
  { id: 'motor', name: 'Motor Insurance', title: 'Hassle-free Vehicle Insurance', summary: 'Covers your valuable vehicle against accidental, external means, third-party damages, and more.',
    covers: ['Comprehensive Insurance', 'Third Party, Fire & Theft Cover', 'Third Party Insurance', 'Trade Plate Insurance', 'Passenger death/injury liabilities'].map((title) => ({ title })) },
  { id: 'property', name: 'Property Insurance', title: 'Fire & Property Insurance', summary: 'Comprehensive protection for commercial properties, houses, equipment, and stocks against fire, natural disasters, burglary, and more.',
    covers: ['Protection against Fire, Flood, and Natural Disasters', 'Burglary and Malicious Damage Cover', 'Business Interruption / Loss of Income Support', 'All Risk Policies for Shops & Houses'].map((title) => ({ title })) },
  { id: 'engineering', name: 'Engineering Insurance', title: 'Engineering Insurance', summary: 'Specialized policies for construction, machinery, and electronics, covering unforeseen physical loss or damage.',
    covers: ['Computer / Electronic All Risk Insurance', 'Machinery Breakdown Insurance', 'Contractor’s Plant & Machinery Insurance', 'Contractor’s & Erection All Risk Insurance'].map((title) => ({ title })) },
  { id: 'personal', name: 'Personal Insurance', title: 'Personal Insurance Policies', summary: 'A wide range of benefit and liability policies to protect you and your loved ones.',
    covers: [
      { title: 'Medical Insurance', text: 'Covers surgical and hospitalization expenses for your family.' },
      { title: 'Personal Accident', text: '24/7 coverage for death and disability due to an accident.' },
      { title: 'Personal Liability', text: 'Covers liability towards third parties for negligent acts.' }] },
  { id: 'group', name: 'Group Insurance', title: 'Group Insurance Policies', summary: 'Protect your most important asset—your employees—and run your business with peace of mind.',
    covers: [
      { title: 'Group Personal Accident', text: 'Covers your entire staff against accidental death and disability under one policy.' },
      { title: 'Group Medical', text: 'Surgical and hospitalization benefits for your staff and their families.' }] },
  { id: 'liability', name: 'Liability & Specialty Insurance', title: 'Liability & Guarantee Policies', summary: 'Shield your business from high legal and liability expenses.',
    covers: [
      { title: 'Workmen Compensation', text: 'Covers employer’s liability towards employees, a mandatory requirement in Sri Lanka.' },
      { title: 'Professional & Product Liability', text: 'For third-party claims arising from your products or services.' },
      { title: 'Fidelity Guarantee', text: 'Covers financial losses from dishonest acts by employees.' }] },
];

/** The key of the service that turns enquiries into emails to the address below (web3forms.com). It is meant to be public: all it can
    do is send to that one address. If it is ever empty, the form opens the visitor's own email program, with everything filled in. */
export const formKey = '94a62fa8-7e96-4ff6-b517-379429308198';

export const contact = { whatsapp: 'https://wa.me/94777315844', phone: '+94 77 731 5844', tel: 'tel:+94777315844', email: 'nalin@globalinsurance.lk',
  address: ['89 1/1, Cotta Road, Colombo 08,', 'Sri Lanka'],
  map: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Global Insurance Brokers & Services (Pvt) Ltd, 89 1/1 Cotta Road, Colombo 08, Sri Lanka')}` };
