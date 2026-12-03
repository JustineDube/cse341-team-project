import User from './schemas/users.js';

export async function getAllUsers() {
  return User.find({}).populate('role').lean();
}

export async function getPaginatedUsers({ filter, page, limit }) {
  const skip = (page - 1) * limit;
  const [users, totalItems] = await Promise.all([
    User.find(filter).populate('role').sort({ username: 1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter)
  ]);
  return { users, totalItems };
}

export async function getUserById(id) {
  return User.findById(id).populate('role').lean();
}

export async function updateUserById(id, updates) {
  return User.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true
  }).populate('role').lean();
}

export async function deleteUserById(id) {
  return User.findByIdAndDelete(id).lean();
}
