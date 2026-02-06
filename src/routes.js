const express = require("express");
const router = express.Router();

const db = require("./db");
const AppError = require("./middlewares/AppError");
const asyncHandler = require("./middlewares/asyncHandler");


function nowISO() {
  return new Date().toISOString();
}
function rowToTask(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    done: Boolean(row.done),
    priority: row.priority,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

/**
 * @openapi
 * components:
 *   schemas:
 *     Task:
 *       type: object
 *       properties:
 *         id: { type: integer, example: 1 }
 *         title: { type: string, example: "Comprar pan" }
 *         done: { type: boolean, example: false }
 *         priority: { type: string, enum: ["baja","media","alta"], example: "media" }
 *         createdAt: { type: string, format: date-time }
 *         updatedAt: { type: string, format: date-time }
 *
 *     PagedTasks:
 *       type: object
 *       properties:
 *         page: { type: integer, example: 1 }
 *         limit: { type: integer, example: 5 }
 *         totalPages: { type: integer, example: 3 }
 *         count: { type: integer, example: 13 }
 *         items:
 *           type: array
 *           items:
 *             $ref: "#/components/schemas/Task"
 * 
 *      TaskStats:
 *          type: object
 *          properties:
 *            total: { type: integer, example: 13   }
 *            done: { type: integer, example: 10   }
 *            pending: { type: integer, example: 3   }
 *            byPriority:
 *                type: object
 *                properties:
 *                  baja: { type: integer, example: 2   }
 *                  media: { type: integer, example: 5   }
 *                  alta: { type: integer, example: 6   }            
 *  
 */

/**
 * @openapi
 * /api/tasks:
 *   get:
 *     summary: Lista tareas con paginación y filtros
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, example: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, example: 5 }
 *       - in: query
 *         name: done
 *         schema: { type: string, example: "true" }
 *         description: "true | false"
 *       - in: query
 *         name: priority
 *         schema: { type: string, enum: ["baja","media","alta"] }
 *       - in: query
 *         name: q
 *         schema: { type: string, example: "pan" }
 *     responses:
 *       200:
 *         description: Lista paginada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/PagedTasks"
 *   post:
 *     summary: Crea una tarea
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title]
 *             properties:
 *               title: { type: string, example: "Estudiar" }
 *               priority: { type: string, enum: ["baja","media","alta"], example: "alta" }
 *     responses:
 *       201:
 *         description: Creada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/Task"
 */




router.get("/api/tasks", asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page || "1", 10), 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit || "5", 10), 1), 50);
  const offset = (page - 1) * limit;

  const where = [];
  const params = {};


  // done=true|false
  if (req.query.done === "true") {
    where.push("done = 1");
  } else if (req.query.done === "false") {
    where.push("done = 0");
  }

  
  // priority
  if (req.query.priority && ["baja", "media", "alta"].includes(req.query.priority)) {
    where.push("priority = @priority");
    params.priority = req.query.priority;
  }

  

  // búsqueda
  const q = (req.query.q || "").trim();
  if (q) {
    where.push("LOWER(title) LIKE LOWER(@q)");
    params.q = `%${q}%`;
  }

  const whereSQL = where.length ? `WHERE ${where.join(" AND ")}` : "";

  // WHERE=["DONE=1", "priority = "media""]

 

  const countRow = db.prepare(`SELECT COUNT(*) as c FROM tasks ${whereSQL}`).get(params);
  const count = countRow.c;
  const totalPages = Math.max(Math.ceil(count / limit), 1);

  const rows = db.prepare(`
    SELECT * FROM tasks
    ${whereSQL}
    ORDER BY datetime(createdAt) DESC
    LIMIT @limit OFFSET @offset
  `).all({ ...params, limit, offset });

  res.json({
    page,
    limit,
    totalPages,
    count,
    items: rows.map(rowToTask)
  });
}));

router.post("/api/tasks", asyncHandler(async (req, res) => {
  const { title, priority = "media" } = req.body;

  if (!title || !String(title).trim()) throw new AppError("title es obligatorio", 400);
  if (!["baja", "media", "alta"].includes(priority)) throw new AppError("priority inválida", 400);

  const t = String(title).trim();
  const now = nowISO();

  const info = db.prepare(`
    INSERT INTO tasks (title, done, priority, createdAt, updatedAt)
    VALUES (@title, 0, @priority, @createdAt, @updatedAt)
  `).run({ title: t, priority, createdAt: now, updatedAt: now });

  const created = db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(info.lastInsertRowid);
  res.status(201).json(rowToTask(created));
}));


/** 
* @openapi
* /api/tasks/stats:
*   get:
*      summary: Estadísiticas de las tareas
*      description: 
*         Devuelve un resumen del estado de las tareas
*      responses:
*         200:
*           description: OK
*           content:
*             application/json:
*               schema: 
*                 $ref: "#/components/schemas/TasksStats"
*                   
*/
router.get("/api/tasks/stats", asyncHandler(async (req, res) => {

  const total = db.prepare(`SELECT COUNT(*) as c FROM tasks`).get().c;
  const done = db.prepare(`SELECT COUNT(*) as c FROM tasks WHERE done = 1`).get().c;
  const pending = total - done;


  const rows = db.prepare(`
    SELECT priority, COUNT(*) as c
    FROM tasks
    GROUP BY priority
    `).all();

   const byPriority = { baja: 0, media: 0, alta: 0 } 
   for (const r of rows) {
    byPriority[r.priority] = r.c;
   }


   res.json({
    total,
    done,
    pending,
    byPriority
   });
}));














/**
 * @openapi
 * /api/tasks/{id}:
 *   get:
 *     summary: Devuelve una tarea por id
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/Task" }
 *       404:
 *         description: No encontrada
 *   patch:
 *     summary: Actualiza parcialmente una tarea
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string, example: "Nuevo título" }
 *               done: { type: boolean, example: true }
 *               priority: { type: string, enum: ["baja","media","alta"] }
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/Task" }
 *       400:
 *         description: Datos inválidos
 *       404:
 *         description: No encontrada
 *   delete:
 *     summary: Elimina una tarea
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       204:
 *         description: Eliminada
 *       404:
 *         description: No encontrada
 */





router.get("/api/tasks/:id", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError("ID inválido", 400);

  const row = db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(id);
  if (!row) throw new AppError("Tarea no encontrada", 404);

  res.json(rowToTask(row));
}));



router.patch("/api/tasks/:id", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError("ID inválido", 400);

  const current = db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(id);
  if (!current) throw new AppError("Tarea no encontrada", 404);

  const payload = {
    title: current.title,
    done: current.done,
    priority: current.priority,
    updatedAt: nowISO(),
    id
  };

  if (req.body.title !== undefined) {
    const v = String(req.body.title).trim();
    if (!v) throw new AppError("title no puede estar vacío", 400);
    payload.title = v;
  }

  if (req.body.done !== undefined) {
    if (typeof req.body.done !== "boolean") throw new AppError("done debe ser boolean", 400);
    payload.done = req.body.done ? 1 : 0;
  }

  if (req.body.priority !== undefined) {
    if (!["baja", "media", "alta"].includes(req.body.priority)) throw new AppError("priority inválida", 400);
    payload.priority = req.body.priority;
  }

  db.prepare(`
    UPDATE tasks
    SET title=@title, done=@done, priority=@priority, updatedAt=@updatedAt
    WHERE id=@id
  `).run(payload);

  const updated = db.prepare(`SELECT * FROM tasks WHERE id = ?`).get(id);
  res.json(rowToTask(updated));
}));

router.delete("/api/tasks/:id", asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError("ID inválido", 400);

  const info = db.prepare(`DELETE FROM tasks WHERE id = ?`).run(id);
  if (info.changes === 0) throw new AppError("Tarea no encontrada", 404);

  res.status(204).send();
}));

module.exports = router;
