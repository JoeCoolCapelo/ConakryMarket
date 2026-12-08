const multer = require('multer');
const { AppError } = require('../core/errors');

const TYPES_AUTORISES = ['image/jpeg', 'image/png', 'image/webp'];

const televersement = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (TYPES_AUTORISES.includes(file.mimetype)) return cb(null, true);
    return cb(new AppError('Format d\'image non accepté (JPEG, PNG ou WebP).', 400, 'IMAGE_FORMAT'));
  },
}).single('image');

// Un seul fichier, champ « image » ; erreurs multer traduites au format de l'API.
function uploadImage(req, res, next) {
  televersement(req, res, (err) => {
    if (!err) return next();
    if (err instanceof AppError) return next(err);
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError('Image trop lourde (5 Mo maximum).', 413, 'IMAGE_TROP_LOURDE'));
    }
    if (err instanceof multer.MulterError) {
      return next(new AppError('Envoi d\'image invalide.', 400, 'IMAGE_INVALIDE'));
    }
    return next(err);
  });
}

module.exports = { uploadImage };
