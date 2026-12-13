const bcrypt = require('bcryptjs');
const config = require('./config');
const User = require('./models/User');
const Inventory = require('./models/Inventory');
const Pizza = require('./models/Pizza');

// The only way to get an admin: created/synced here from env vars on every boot,
// so changing ADMIN_EMAIL / ADMIN_PASSWORD in .env and restarting always works.
async function ensureAdmin() {
  const { email, password } = config.admin;
  const admin = (await User.findOne({ role: 'admin' })) || (await User.findOne({ email }));

  if (!admin) {
    await User.create({ name: 'Admin', email, passwordHash: await bcrypt.hash(password, 10), role: 'admin', verified: true });
    console.log(`Admin account created: ${email}`);
    return;
  }

  let changed = false;
  if (admin.role !== 'admin') { admin.role = 'admin'; changed = true; }
  if (admin.email !== email) { admin.email = email; changed = true; }
  if (!admin.verified) { admin.verified = true; changed = true; }
  if (!(await bcrypt.compare(password, admin.passwordHash))) {
    admin.passwordHash = await bcrypt.hash(password, 10);
    changed = true;
  }
  if (changed) {
    await admin.save();
    console.log(`Admin account synced from .env: ${email}`);
  }
}

const INVENTORY = [
  // category, name, price, qty, threshold
  ['base', 'Classic Hand-Tossed', 40, 100, 20],
  ['base', 'Thin Crust', 45, 100, 20],
  ['base', 'Cheese Burst', 70, 100, 20],
  ['base', 'Whole Wheat', 55, 100, 20],
  ['base', 'Gluten-Free', 80, 100, 20],
  ['sauce', 'Tomato Marinara', 10, 100, 20],
  ['sauce', 'Spicy Arrabbiata', 15, 100, 20],
  ['sauce', 'Basil Pesto', 25, 100, 20],
  ['sauce', 'Smoky BBQ', 20, 100, 20],
  ['sauce', 'White Garlic', 20, 100, 20],
  ['cheese', 'Mozzarella', 30, 100, 20],
  ['cheese', 'Cheddar', 30, 100, 20],
  ['cheese', 'Parmesan', 35, 100, 20],
  ['cheese', 'Vegan Cheese', 45, 100, 20],
  ['veggie', 'Onion', 10, 100, 20],
  ['veggie', 'Capsicum', 15, 100, 20],
  ['veggie', 'Tomato', 10, 100, 20],
  ['veggie', 'Mushroom', 25, 100, 20],
  ['veggie', 'Sweet Corn', 15, 100, 20],
  ['veggie', 'Black Olives', 25, 100, 20],
  ['veggie', 'Jalapeno', 15, 100, 20],
  ['veggie', 'Paneer', 40, 100, 20],
];

const PIZZAS = [
  ['Margherita', '🍅', 'Classic tomato, mozzarella and fresh tomato slices.', 199, 'Classic Hand-Tossed', 'Tomato Marinara', 'Mozzarella', ['Tomato']],
  ['Farmhouse', '🌽', 'Loaded with garden vegetables on a thin crust.', 299, 'Thin Crust', 'Tomato Marinara', 'Mozzarella', ['Onion', 'Capsicum', 'Mushroom', 'Sweet Corn']],
  ['Spicy Paneer', '🌶️', 'Fiery arrabbiata, paneer and jalapeno on cheese burst.', 349, 'Cheese Burst', 'Spicy Arrabbiata', 'Cheddar', ['Paneer', 'Jalapeno', 'Onion']],
  ['BBQ Garden', '🥦', 'Smoky BBQ sauce with mushrooms, olives and capsicum.', 329, 'Whole Wheat', 'Smoky BBQ', 'Mozzarella', ['Mushroom', 'Black Olives', 'Capsicum']],
];

async function seedMenu() {
  if ((await Inventory.countDocuments()) === 0) {
    await Inventory.insertMany(
      INVENTORY.map(([category, name, price, quantity, threshold]) => ({ category, name, price, quantity, threshold }))
    );
    console.log('Seeded inventory');
  }
  if ((await Pizza.countDocuments()) === 0) {
    const items = await Inventory.find();
    const id = (category, name) => {
      const it = items.find((i) => i.category === category && i.name === name);
      if (!it) throw new Error(`Seed: missing ${category} ${name}`);
      return it._id;
    };
    await Pizza.insertMany(
      PIZZAS.map(([name, emoji, description, price, base, sauce, cheese, veggies]) => ({
        name,
        emoji,
        description,
        price,
        base: id('base', base),
        sauce: id('sauce', sauce),
        cheese: id('cheese', cheese),
        veggies: veggies.map((v) => id('veggie', v)),
      }))
    );
    console.log('Seeded pizzas');
  }
}

module.exports = { ensureAdmin, seedMenu };
