// Business details used on every page. Change them here, then run: npm run build
module.exports = {
  url: 'https://www.globalinsurance.lk',
  name: 'Global Insurance Brokers & Services (Pvt) Ltd',
  founded: 2007,
  phone: { display: '+94 77 731 5844', link: '+94777315844' },
  email: 'nalin@globalinsurance.lk',
  address: { street: '89 1/1, Cotta Road', city: 'Colombo 08', country: 'Sri Lanka' },

  // Address of a form service (one that accepts a JSON POST). While this is empty the
  // enquiry form opens the visitor's own email app with the message filled in.
  formEndpoint: '',

  // Set to true once a lawyer or compliance officer has approved the privacy policy,
  // terms, claims and complaints pages. This removes the "Draft" notice from them.
  legalApproved: false,

  insurers: [
    ['aia', 'AIA Insurance'], ['allianz', 'Allianz'], ['amana', 'Amana Takaful Insurance'],
    ['ceylinco-general', 'Ceylinco VIP On the Spot'], ['ceylinco-life', 'Ceylinco Life'],
    ['fairfirst', 'Fairfirst Insurance'], ['hnb-general', 'HNB General Insurance'],
    [null, 'HNB Life'], // renamed from HNB Assurance in 2026: add the new logo when HNB supplies it
    ['lolc-general', 'LOLC General Insurance'], ['mbsl', 'MBSL Insurance'], ['orient', 'Orient Insurance'],
    ['peoples', "People's Insurance"], ['sanasa-general', 'Sanasa General Insurance'],
    ['softlogic-life', 'Softlogic Life'], ['slic', 'Sri Lanka Insurance'], ['union', 'Union Assurance'],
  ],

  // Captions say only what the photo shows. Add project, year and cover once clients agree.
  photos: [
    [12, 'Island airstrip from the air'], [7, 'Inside a tunnel under construction'],
    [11, 'Underwater restaurant'], [13, 'Bridge deck on scaffolding'],
    [2, 'Fitting a large machine wheel'], [8, 'Rock breakwater'],
    [4, 'High-rise under construction'], [1, 'Heavy machinery on a low loader'],
    [5, 'Steelwork in a deep excavation'], [10, 'Island harbour from above'],
    [3, 'Cutting steel plate'], [6, 'Site visit'],
  ],

  products: [
    {
      slug: 'motor', icon: 'car', name: 'Motor insurance',
      title: 'Motor insurance broker in Colombo',
      lead: 'Cover for your vehicle against accidental damage, and for the harm it could cause to other people and their property.',
      covers: [['Comprehensive'], ['Third party, fire and theft'], ['Third party only'], ['Trade plate'], ['Passenger death and injury liability']],
      ready: ['Vehicle registration number, make, model and year', 'What the vehicle is used for', 'Its current market value', 'Any claims in recent years'],
    },
    {
      slug: 'property', icon: 'house', name: 'Fire and property insurance',
      title: 'Fire and property insurance broker in Colombo',
      lead: 'Protection for commercial buildings, houses, equipment and stock against fire, natural disasters, burglary and more.',
      covers: [['Fire, flood and natural disasters'], ['Burglary and malicious damage'], ['Business interruption and loss of income'], ['All risks policies for shops and houses']],
      ready: ['Address and type of building', 'Rebuilding cost of the building', 'Value of contents, equipment or stock', 'Fire and security measures in place'],
    },
    {
      slug: 'engineering', icon: 'hard-hat', name: 'Engineering insurance',
      title: 'Engineering and construction insurance broker in Sri Lanka',
      lead: 'Policies for construction, machinery and electronics that cover unforeseen physical loss or damage.',
      covers: [['Contractor’s and erection all risks'], ['Contractor’s plant and machinery'], ['Machinery breakdown'], ['Computer and electronic all risks']],
      ready: ['Contract value and project period', 'Location and description of the works', 'List of plant and machinery with values', 'Insurance clauses from your contract'],
      photos: [13, 7, 2, 4],
    },
    {
      slug: 'personal', icon: 'heart-pulse', name: 'Medical and personal insurance',
      title: 'Medical and personal accident insurance broker in Colombo',
      lead: 'Benefit and liability policies that protect you and the people close to you.',
      covers: [
        ['Medical insurance', 'Surgical and hospitalisation expenses for your family.'],
        ['Personal accident', '24-hour cover for death and disability caused by an accident.'],
        ['Personal liability', 'Your liability to other people for negligent acts.'],
      ],
      ready: ['Ages of the people to be covered', 'The kind of cover you want', 'Any policy you already hold'],
    },
    {
      slug: 'group', icon: 'users', name: 'Group insurance for staff',
      title: 'Group medical and accident insurance broker in Sri Lanka',
      lead: 'Look after your employees and their families under one policy.',
      covers: [
        ['Group personal accident', 'Accidental death and disability cover for your entire staff under one policy.'],
        ['Group medical', 'Surgical and hospitalisation benefits for your staff and their families.'],
      ],
      ready: ['Number of employees and their age range', 'Whether families are included', 'Benefit limits you have in mind', 'Your current policy, if you have one'],
    },
    {
      slug: 'liability', icon: 'scale', name: 'Liability and guarantee insurance',
      title: 'Business liability insurance broker in Colombo',
      lead: 'Shield your business from high legal and liability expenses.',
      covers: [
        ['Workmen’s compensation', 'Your liability as an employer towards your employees.'],
        ['Professional and product liability', 'Third-party claims arising from your services or products.'],
        ['Fidelity guarantee', 'Financial losses from dishonest acts by employees.'],
      ],
      ready: ['What your business does', 'Annual turnover and number of employees', 'Any contract that sets the cover you need', 'Past claims made against you'],
    },
  ],
};
