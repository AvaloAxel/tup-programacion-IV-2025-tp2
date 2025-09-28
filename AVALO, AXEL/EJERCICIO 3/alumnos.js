// alumnos.js
import { Router } from "express";
import { db } from "./db.js";
import { nombreNoVacio, idValido, validarNotas } from "./validaciones.js";

const router = Router();

async function materiaExiste(materia_id) {
  const [rows] = await db.execute(
    "SELECT 1 FROM ejer_3_materias WHERE id = ? LIMIT 1",
    [materia_id]
  );
  return rows.length > 0;
}

async function existeAlumnoMateria(nombre, materia_id, excluirId = null) {
  const sql = excluirId
    ? "SELECT 1 FROM ejer_3_alumnos WHERE nombre = ? AND materia_id = ? AND id <> ? LIMIT 1"
    : "SELECT 1 FROM ejer_3_alumnos WHERE nombre = ? AND materia_id = ? LIMIT 1";
  const params = excluirId ? [nombre.trim(), materia_id, excluirId] : [nombre.trim(), materia_id];
  const [rows] = await db.execute(sql, params);
  return rows.length > 0;
}

// Crear alumno
router.post("/", async (req, res) => {
  try {
    const { nombre, materia_id, nota1, nota2, nota3 } = req.body || {};
    if (!nombreNoVacio(nombre)) return res.status(400).json({ ok: false, msg: "nombre requerido" });
    if (!idValido(materia_id)) return res.status(400).json({ ok: false, msg: "materia_id inválido" });
    if (!(await materiaExiste(Number(materia_id)))) return res.status(404).json({ ok: false, msg: "materia inexistente" });
    if (!validarNotas(nota1, nota2, nota3)) return res.status(400).json({ ok: false, msg: "notas inválidas (enteras 0..10)" });
    if (await existeAlumnoMateria(nombre, Number(materia_id))) {
      return res.status(409).json({ ok: false, msg: "ya existe ese alumno en esa materia" });
    }

    const [r] = await db.execute(
      "INSERT INTO ejer_3_alumnos (nombre, materia_id, nota1, nota2, nota3) VALUES (?, ?, ?, ?, ?)",
      [nombre.trim(), Number(materia_id), Number(nota1), Number(nota2), Number(nota3)]
    );
    res.status(201).json({ ok: true, id: r.insertId });
  } catch (e) {
    if (e?.code === "ER_DUP_ENTRY") return res.status(409).json({ ok: false, msg: "ya existe ese alumno en esa materia" });
    console.error(e);
    res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

// Listar (con filtros opcionales ?materia_id= & ?nombre=)
router.get("/", async (req, res) => {
  try {
    const { materia_id, nombre } = req.query;

    let sql = "SELECT id, nombre, materia_id, nota1, nota2, nota3 FROM ejer_3_alumnos";
    const where = [];
    const params = [];

    if (materia_id !== undefined) {
      if (!idValido(materia_id)) return res.status(400).json({ ok: false, msg: "materia_id inválido" });
      where.push("materia_id = ?");
      params.push(Number(materia_id));
    }
    if (nombre !== undefined && nombre.toString().trim()) {
      where.push("LOWER(nombre) LIKE LOWER(?)");
      params.push(`%${nombre.toString().trim()}%`);
    }
    if (where.length) sql += " WHERE " + where.join(" AND ");
    sql += " ORDER BY id DESC";

    const [rows] = await db.execute(sql, params);
    const data = rows.map(a => ({
      ...a,
      promedio: Math.round(((a.nota1 + a.nota2 + a.nota3) / 3) * 100) / 100,
    }));
    res.json({ ok: true, data });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

// Leer uno
router.get("/:id", async (req, res) => {
  const { id } = req.params;
  if (!idValido(id)) return res.status(400).json({ ok: false, msg: "id inválido" });
  const [rows] = await db.execute(
    "SELECT id, nombre, materia_id, nota1, nota2, nota3 FROM ejer_3_alumnos WHERE id = ?",
    [id]
  );
  if (!rows.length) return res.status(404).json({ ok: false, msg: "no encontrado" });
  const a = rows[0];
  const promedio = Math.round(((a.nota1 + a.nota2 + a.nota3) / 3) * 100) / 100;
  res.json({ ok: true, data: { ...a, promedio } });
});

// Modificar (valida duplicado si cambia nombre o materia)
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!idValido(id)) return res.status(400).json({ ok: false, msg: "id inválido" });

    const { nombre, materia_id, nota1, nota2, nota3 } = req.body || {};

    const [curRows] = await db.execute("SELECT nombre, materia_id, nota1, nota2, nota3 FROM ejer_3_alumnos WHERE id = ?", [id]);
    if (!curRows.length) return res.status(404).json({ ok: false, msg: "no encontrado" });
    const cur = curRows[0];

    const newNombre = nombre !== undefined ? nombre.trim() : cur.nombre;
    const newMateriaId = materia_id !== undefined ? Number(materia_id) : cur.materia_id;

    if (!nombreNoVacio(newNombre)) return res.status(400).json({ ok: false, msg: "nombre inválido" });
    if (!idValido(newMateriaId)) return res.status(400).json({ ok: false, msg: "materia_id inválido" });
    if (!(await materiaExiste(newMateriaId))) return res.status(404).json({ ok: false, msg: "materia inexistente" });

    // Validar notas si llegan (enteras 0..10)
    const notas = {
      n1: nota1 !== undefined ? Number(nota1) : cur.nota1,
      n2: nota2 !== undefined ? Number(nota2) : cur.nota2,
      n3: nota3 !== undefined ? Number(nota3) : cur.nota3,
    };
    if ([nota1, nota2, nota3].some(v => v !== undefined) && !validarNotas(notas.n1, notas.n2, notas.n3)) {
      return res.status(400).json({ ok: false, msg: "notas inválidas (enteras 0..10)" });
    }

    if (await existeAlumnoMateria(newNombre, newMateriaId, Number(id))) {
      return res.status(409).json({ ok: false, msg: "ya existe ese alumno en esa materia" });
    }

    const sets = [];
    const params = [];
    if (nombre !== undefined) { sets.push("nombre = ?"); params.push(newNombre); }
    if (materia_id !== undefined) { sets.push("materia_id = ?"); params.push(newMateriaId); }
    if (nota1 !== undefined) { sets.push("nota1 = ?"); params.push(Number(nota1)); }
    if (nota2 !== undefined) { sets.push("nota2 = ?"); params.push(Number(nota2)); }
    if (nota3 !== undefined) { sets.push("nota3 = ?"); params.push(Number(nota3)); }
    if (!sets.length) return res.json({ ok: true, msg: "sin cambios" });

    params.push(Number(id));
    const [r] = await db.execute(
      `UPDATE ejer_3_alumnos SET ${sets.join(", ")} WHERE id = ?`,
      params
    );
    if (!r.affectedRows) return res.status(404).json({ ok: false, msg: "no encontrado" });
    res.json({ ok: true });
  } catch (e) {
    if (e?.code === "ER_DUP_ENTRY") return res.status(409).json({ ok: false, msg: "ya existe ese alumno en esa materia" });
    console.error(e);
    res.status(500).json({ ok: false, msg: "error de servidor" });
  }
});

export default router;
