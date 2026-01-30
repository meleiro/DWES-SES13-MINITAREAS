const path = require("path");
const express = require("express");

const routes = require("./routes");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./docs/swagger");
const errorHandler = require("./middlewares/errorHandler");

const app = express();

// Body JSON
app.use(express.json());

// Vista mínima (estáticos)
app.use(express.static(path.join(__dirname, "..", "public")));

// Swagger
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Rutas API
app.use(routes);

// 404
app.use((req, res) => {
  if (req.accepts("html") && !req.path.startsWith("/api")) {
    return res.status(404).send(`<h2>404</h2><p>Ruta no encontrada</p><a href="/">Volver</a>`);
  }
  res.status(404).json({ error: "Ruta no encontrada" });
});

// Errores centralizados (último)
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Web:  http://localhost:${PORT}/`);
  console.log(`Docs: http://localhost:${PORT}/docs`);
  console.log(`API:  http://localhost:${PORT}/api/tasks`);
});
