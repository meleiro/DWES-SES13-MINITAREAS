module.exports = (err, req, res, next) => {
  console.error("ERROR:", err);

  const status = err.statusCode || 500;
  const message = err.message || "Error interno del servidor";

  // Si el cliente quiere HTML (navegador)
  if (req.accepts("html") && !req.path.startsWith("/api")) {
    return res.status(status).send(`
      <h2>${status}</h2>
      <p>${message}</p>
      <p><a href="/">Volver</a></p>
    `);
  }

  // API JSON
  res.status(status).json({ error: message });
};
