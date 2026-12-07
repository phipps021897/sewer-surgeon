// Business facts used across the whole site. Change them here, then run `node build.mjs`.
export const site = {
  url: 'https://sewersurgeon.co.uk',
  name: 'Sewer Surgeon',
  legalName: 'Sewer Surgeon & Plumbing Ltd',
  strapline: 'If your drains are slow, we can make them flow',
  phoneDisplay: '07364 112150',
  phoneE164: '+447364112150',
  email: '', // add when known, e.g. 'info@sewersurgeon.co.uk'
  baseTown: 'Weymouth',
  county: 'Dorset',
  geo: { lat: 50.6144, lng: -2.4576 }, // Weymouth town centre (service-area business, no public address)
  yearsExperience: '20+',
  google: {
    rating: '5.0',
    count: 28,
    asOf: 'December 2026',
    url: 'https://maps.google.com/maps?cid=3778241959083393688',
  },
  checkatradeUrl: 'https://www.checkatrade.com/trades/sewersurgeonandplumbinglimited/reviews',
  facebook: 'https://www.facebook.com/profile.php?id=61582546121718',
  instagram: 'https://www.instagram.com/sewer.surgeon/',
  // Quote form: the address given by the form service (Formspree, Web3Forms or similar).
  // Web3Forms also needs its access key. Leave endpoint empty to show a call-back panel instead.
  form: { endpoint: '', accessKey: '' },
  // Google Search Console: paste the content value of the verification meta tag here.
  googleSiteVerification: '',
  // Logo: drop the real file at public/assets/logo.png and set this to '/assets/logo.png'.
  logo: '/assets/logo.png',
  // Gallery media: files placed in public/media/, listed here as { src, poster?, caption }.
  videos: [
    { src: '/media/drain-job-1.mp4', caption: 'On the job with Sewer Surgeon' },
    { src: '/media/drain-job-2.mp4', caption: 'Drainage work in Dorset' },
    { src: '/media/drain-job-3.mp4', caption: 'Drainage work in Dorset' },
  ],
  photos: [],
  // Testimonials the business has permission to republish: { quote, name, town, service }.
  testimonials: [],
  // Wider coverage listed on the old site. Shown on the areas page as "by arrangement".
  widerAreas: ['Hampshire', 'Berkshire', 'Surrey', 'London'],
};
