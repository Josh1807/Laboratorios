// Importamos el cliente de Supabase configurado en supabase.js
import { supabase } from "./supabase.js";

//****************************************
// Referencias a elementos del DOM (por vista)
//****************************************
// Disponibilidad.html
const tbodyDisponibilidad = document.getElementById("tbodyDisponibilidad");

// Reservas.html
const formReserva = document.querySelector("#contenido form");
const txtReservaUsuario = document.getElementById("username");
const txtReservaCorreo = document.getElementById("email");
const txtReservaPassword = document.getElementById("password");
const txtReservaConsola = document.getElementById("consola");
const txtReservaStock = document.getElementById("disponibilidad");

// Login.html (si existe un formulario cuando no es el de reservas)
const esVistaLogin = window.location.pathname.toLowerCase().includes("login");
const formLogin = esVistaLogin ? document.querySelector("#contenido form") : null;

//****************************************
// Helpers de DOM y alertas (SweetAlert2)
//****************************************
const mostrarAlerta = (titulo, texto = "", icono = "info") => {
  if (typeof Swal !== "undefined") {
    return Swal.fire({
      title: titulo,
      text: texto,
      icon: icono
    });
  }
  alert(texto ? `${titulo}: ${texto}` : titulo);
};

const limpiarFormularioReserva = () => {
  if (!formReserva) return;
  formReserva.reset();
};

//****************************************
// Funciones de consulta y registro (Supabase)
//****************************************
const consultarDisponibilidad = async () => {
  if (!tbodyDisponibilidad) return;

  try {
    const { data, error } = await supabase
      .from("consolas")
      .select("*")
      .order("id", { ascending: true });

    if (error) {
      console.error("Error al consultar disponibilidad:", error);
      await mostrarAlerta("Error al cargar consolas", error.message, "error");
      return;
    }

    tbodyDisponibilidad.innerHTML = "";

    if (!data || data.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 3;
      td.textContent = "No hay consolas registradas.";
      tr.appendChild(td);
      tbodyDisponibilidad.appendChild(tr);
      return;
    }

    const fragment = document.createDocumentFragment();

    data.forEach((item) => {
      const tr = document.createElement("tr");
      tr.setAttribute("data-id", item.id ?? "");

      const tdConsola = document.createElement("td");
      tdConsola.textContent = item.consola ?? item.nombre ?? "";
      tr.appendChild(tdConsola);

      const tdPrecio = document.createElement("td");
      const precioValor = item.precio ?? "";
      tdPrecio.textContent = precioValor !== "" ? `$${precioValor}` : "—";
      tr.appendChild(tdPrecio);

      const tdDisponibilidad = document.createElement("td");
      if (typeof item.disponibilidad === "boolean") {
        tdDisponibilidad.textContent = item.disponibilidad ? "Disponible" : "No disponible";
      } else if (item.disponibilidad !== undefined && item.disponibilidad !== null) {
        tdDisponibilidad.textContent = String(item.disponibilidad);
      } else if (item.estado_oficial) {
        tdDisponibilidad.textContent = item.estado_oficial;
      } else {
        tdDisponibilidad.textContent = "Consultar";
      }
      tr.appendChild(tdDisponibilidad);

      fragment.appendChild(tr);
    });

    tbodyDisponibilidad.appendChild(fragment);
  } catch (err) {
    console.error("Error inesperado en consultarDisponibilidad:", err);
    await mostrarAlerta("Error inesperado", "Revisa la consola del navegador.", "error");
  }
};

const registrarReserva = async (event) => {
  event.preventDefault();

  const usuario = (txtReservaUsuario?.value || "").trim();
  const correo = (txtReservaCorreo?.value || "").trim();
  const password = (txtReservaPassword?.value || "").trim();
  const consola = (txtReservaConsola?.value || "").trim();
  const stock = Number(txtReservaStock?.value || 0);

  if (!usuario || !correo || !password || !consola || stock <= 0) {
    await mostrarAlerta(
      "Campos incompletos",
      "Completa todos los campos y asegúrate de ingresar una cantidad válida.",
      "warning"
    );
    return;
  }

  try {
    // 1. Registrar o verificar usuario en 'usuarios' si la tabla existe
    const { error: errorUsuario } = await supabase
      .from("usuarios")
      .upsert([{ username: usuario, email: correo }], { onConflict: "email" });

    if (errorUsuario) {
      console.warn("Aviso al registrar usuario:", errorUsuario.message);
    }

    // 2. Guardar la reserva en la tabla 'reservas'
    const { error } = await supabase.from("reservas").insert([
      {
        username: usuario,
        email: correo,
        consola: consola,
        cantidad: stock
      }
    ]);

    if (error) {
      console.error("Error al guardar reserva:", error);
      await mostrarAlerta("Error al registrar reserva", error.message, "error");
      return;
    }

    await mostrarAlerta("Reserva registrada", "Tu solicitud se guardó correctamente.", "success");
    limpiarFormularioReserva();
  } catch (err) {
    console.error("Error inesperado en registrarReserva:", err);
    await mostrarAlerta("Error inesperado", "Revisa la consola del navegador.", "error");
  }
};

const registrarUsuarioLogin = async (event) => {
  event.preventDefault();

  const usernameInput = document.getElementById("username");
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");

  const username = (usernameInput?.value || "").trim();
  const email = (emailInput?.value || "").trim();
  const password = (passwordInput?.value || "").trim();

  if (!username || !email || !password) {
    await mostrarAlerta("Campos incompletos", "Completa usuario, correo y contraseña.", "warning");
    return;
  }

  try {
    const { error } = await supabase.from("usuarios").insert([
      {
        username,
        email
      }
    ]);

    if (error) {
      console.error("Error al registrar usuario:", error);
      await mostrarAlerta("Error de registro", error.message, "error");
      return;
    }

    await mostrarAlerta("Registro exitoso", "Usuario guardado en Supabase.", "success");
    formLogin.reset();
  } catch (err) {
    console.error("Error inesperado en registrarUsuarioLogin:", err);
    await mostrarAlerta("Error inesperado", "Revisa la consola del navegador.", "error");
  }
};

//****************************************
// Eventos e inicialización
//****************************************
window.addEventListener("DOMContentLoaded", async () => {
  if (tbodyDisponibilidad) {
    await consultarDisponibilidad();
  }
});

if (formReserva && !esVistaLogin) {
  formReserva.addEventListener("submit", registrarReserva);
}

if (formLogin) {
  formLogin.addEventListener("submit", registrarUsuarioLogin);
}