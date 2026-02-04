const jwt = require("jsonwebtoken");

function getToken(req) {
  const header = req.headers.authorization || "";
  const [type, token] = header.split(" ");
  if (type !== "Bearer" || !token) {
    return null;
  }
  return token;
}

function requireAdmin(req, res, next) {
  const token = getToken(req);
  if (!token) {
    return res.status(401).json({ error: "Missing authorization token." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "change-me");
    if (payload.role !== "admin") {
      return res.status(403).json({ error: "Forbidden." });
    }
    req.admin = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid token." });
  }
}

function requireClient(req, res, next) {
  const token = getToken(req);
  if (!token) {
    return res.status(401).json({ error: "Missing authorization token." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "change-me");
    if (payload.role !== "client") {
      return res.status(403).json({ error: "Forbidden." });
    }
    req.client = payload;
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid token." });
  }
}

module.exports = {
  requireAdmin,
  requireClient
};
