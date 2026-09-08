const db = require('../config/db');
const { signToken } = require('../config/jwt');
const bcrypt = require('bcryptjs');

exports.register = async (req, res, next) => {
  try {
    const { nom, email, mot_de_passe, role } = req.body;
    
    const { rows: existingRows } = await db.query('SELECT id FROM clients WHERE email = $1 LIMIT 1', [email]);
    if (existingRows.length > 0) return res.status(400).json({ message: 'Email déjà utilisé' });

    const uid = `C${Date.now()}`;
    const salt = await bcrypt.genSalt(10);
    const hashed_mot_de_passe = await bcrypt.hash(mot_de_passe, salt);

    const { rows: insertRows } = await db.query(
      'INSERT INTO clients (uid, nom, email, mot_de_passe, role) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [uid, nom, email, hashed_mot_de_passe, role || 'acheteur']
    );
    const client = insertRows[0];
    
    const token = signToken({ uid: client.uid });
    
    const user = { ...client };
    delete user.mot_de_passe;

    res.status(201).json({ token, user });
  } catch (error) {
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, mot_de_passe } = req.body;
    
    const { rows } = await db.query('SELECT * FROM clients WHERE email = $1 LIMIT 1', [email]);
    const client = rows[0];
    
    if (!client) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    const isMatch = await bcrypt.compare(mot_de_passe, client.mot_de_passe);
    if (!isMatch) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }
    
    const token = signToken({ uid: client.uid });
    
    const user = { ...client };
    delete user.mot_de_passe;

    res.json({ token, user });
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res, next) => {
  res.json(req.user);
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { nom, telephone, ville, age, mot_de_passe } = req.body;
    
    const fields = [];
    const values = [];
    let queryIndex = 1;

    if (nom) {
      fields.push(`nom = $${queryIndex++}`);
      values.push(nom);
    }
    if (telephone !== undefined) {
      fields.push(`telephone = $${queryIndex++}`);
      values.push(telephone);
    }
    if (ville !== undefined) {
      fields.push(`ville = $${queryIndex++}`);
      values.push(ville);
    }
    if (age !== undefined) {
      fields.push(`age = $${queryIndex++}`);
      values.push(age);
    }
    if (mot_de_passe) {
      const salt = await bcrypt.genSalt(10);
      const hashed = await bcrypt.hash(mot_de_passe, salt);
      fields.push(`mot_de_passe = $${queryIndex++}`);
      values.push(hashed);
    }

    if (req.file) {
      fields.push(`photo_profil = $${queryIndex++}`);
      values.push(`http://localhost:5000/uploads/profiles/${req.file.filename}`);
    }

    if (fields.length === 0) {
        return res.json({ message: 'Aucune modification apportée', user: req.user });
    }

    values.push(req.user.uid);
    const query = `UPDATE clients SET ${fields.join(', ')} WHERE uid = $${queryIndex} RETURNING *`;
    
    const { rows } = await db.query(query, values);
    const client = rows[0];

    const user = { ...client };
    delete user.mot_de_passe;

    res.json({ message: 'Profil mis à jour avec succès', user });
  } catch (error) {
    next(error);
  }
};
