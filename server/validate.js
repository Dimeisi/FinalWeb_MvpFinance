// Server-side checks. The browser checks forms too, but anyone can skip the
// browser, so the server must never trust incoming data.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+7\d{10}$/;
const INDUSTRIES = ['food', 'tech', 'health', 'education', 'energy', 'agriculture',
  'retail', 'tourism', 'logistics', 'construction'];
const STAGES = ['early', 'growth', 'expansion'];

function ageFrom(birthDate) {
  const b = new Date(birthDate);
  if (Number.isNaN(b.getTime())) return -1;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const beforeBirthday = now.getMonth() < b.getMonth() ||
    (now.getMonth() === b.getMonth() && now.getDate() < b.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const int = (v) => (Number.isInteger(Number(v)) ? Number(v) : NaN);

function validateRegistration(body) {
  const data = {
    role: body.role,
    full_name: text(body.full_name),
    email: text(body.email).toLowerCase(),
    phone: text(body.phone).replace(/[\s()-]/g, ''),
    birth_date: text(body.birth_date),
    password: typeof body.password === 'string' ? body.password : '',
  };
  const errors = {};
  if (!['investor', 'business'].includes(data.role)) errors.role = 'Choose investor or business.';
  if (data.full_name.length < 2) errors.full_name = 'Please enter your full name.';
  if (!EMAIL_RE.test(data.email)) errors.email = 'Enter an email like name@mail.kz.';
  if (!PHONE_RE.test(data.phone)) errors.phone = 'Enter a phone number like +7 701 234 56 78.';
  const age = ageFrom(data.birth_date);
  if (age < 18 || age > 120) errors.birth_date = 'You must be at least 18 years old.';
  if (data.password.length < 8) errors.password = 'Use at least 8 characters.';
  return { data, errors };
}

function validateListing(body) {
  const data = {
    name: text(body.name),
    industry: body.industry,
    city: text(body.city),
    stage: body.stage,
    tagline: text(body.tagline),
    description: text(body.description),
    use_of_funds: text(body.use_of_funds),
    funding_goal: int(body.funding_goal),
    valuation: int(body.valuation),
    min_investment: int(body.min_investment),
    founded: body.founded ? int(body.founded) : null,
    employees: body.employees ? int(body.employees) : null,
  };
  const errors = {};
  if (data.name.length < 2) errors.name = 'Please enter the company name.';
  if (!INDUSTRIES.includes(data.industry)) errors.industry = 'Choose an industry.';
  if (data.city.length < 2) errors.city = 'Please enter the city.';
  if (!STAGES.includes(data.stage)) errors.stage = 'Choose a stage.';
  if (data.tagline.length < 10 || data.tagline.length > 80) errors.tagline = 'Write 10–80 characters.';
  if (data.description.length < 50) errors.description = 'Write at least 50 characters.';
  if (data.use_of_funds.length < 20) errors.use_of_funds = 'Write at least 20 characters.';
  if (!(data.funding_goal >= 1000000)) errors.funding_goal = 'The goal must be at least ₸1,000,000.';
  if (!(data.valuation > data.funding_goal)) errors.valuation = 'Valuation must be higher than the goal.';
  const equity = (data.funding_goal / data.valuation) * 100;
  if (!errors.valuation && (equity < 1 || equity > 49)) {
    errors.valuation = 'Equity offered must be between 1% and 49%.';
  }
  if (!(data.min_investment >= 1000) || data.min_investment > data.funding_goal) {
    errors.min_investment = 'Minimum investment must be between ₸1,000 and the goal.';
  }
  return { data, errors };
}

module.exports = { validateRegistration, validateListing, EMAIL_RE };
