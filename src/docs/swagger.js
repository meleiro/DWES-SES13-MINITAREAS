const swaggerJSDoc = require("swagger-jsdoc");

module.exports = swaggerJSDoc({
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Mini Tasks API (SQLite)",
      version: "1.0.0",
      description: "API pequeña con errores centralizados, filtros/paginación y Swagger"
    }
  },
  apis: [__dirname + "/../routes.js"]
});
