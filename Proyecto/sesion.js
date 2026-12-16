import { supabase } from "./supabase.js";

const CORREOS_ADMIN = ["jofallasr@edu.uc.ac.cr"];

export function obtenerUsuarioSesion() {
  try {
    const raw = localStorage.getItem("usuarioSesion");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function cerrarSesionUsuario() {
  localStorage.removeItem("usuarioSesion");
}

export function obtenerRolUsuario(usuario = obtenerUsuarioSesion()) {
  if (!usuario) return "invitado";

  const rol = String(usuario.rol ?? usuario.role ?? "").toLowerCase().trim();
  const email = String(usuario.email ?? "").toLowerCase().trim();

  if (rol === "admin" || CORREOS_ADMIN.includes(email)) {
    return "admin";
  }

  return "usuario";
}

export function esAdminUsuario(usuario = obtenerUsuarioSesion()) {
  return obtenerRolUsuario(usuario) === "admin";
}

export function esUsuarioNormal(usuario = obtenerUsuarioSesion()) {
  return obtenerRolUsuario(usuario) === "usuario";
}

export async function obtenerItemsCarritoUsuario() {
  const usuario = obtenerUsuarioSesion();
  if (!usuario || !usuario.email) return [];

  const { data, error } = await supabase
    .from("carrito")
    .select("*")
    .eq("email", usuario.email)
    .order("id", { ascending: true });

  if (error) {
    console.error("Error al consultar carrito del usuario:", error);
    return [];
  }
  return data || [];
}

export async function actualizarContadorCarrito(selectorContador = "#contadorCarritoHeader") {
  const badge = document.querySelector(selectorContador);
  if (!badge) return;

  const usuario = obtenerUsuarioSesion();
  if (!usuario || !usuario.email) {
    badge.textContent = "0";
    return;
  }

  const items = await obtenerItemsCarritoUsuario();
  const totalUnidades = items.reduce((acc, item) => acc + Number(item.cantidad || 1), 0);
  badge.textContent = String(totalUnidades);
}

export async function agregarAlCarritoUsuario({ consola_id = null, consola, cantidad = 1, lugar_entrega = "" }) {
  const usuario = obtenerUsuarioSesion();
  if (!usuario || !usuario.email) {
    return { ok: false, motivo: "no_sesion" };
  }

  const { data: existente, error: errorBusqueda } = await supabase
    .from("carrito")
    .select("*")
    .eq("email", usuario.email)
    .ilike("consola", consola)
    .limit(1);

  if (errorBusqueda) {
    return { ok: false, error: errorBusqueda.message };
  }

  if (Array.isArray(existente) && existente.length > 0) {
    const fila = existente[0];
    const nuevaCantidad = Number(fila.cantidad || 1) + Number(cantidad);
    const { error: errorUpdate } = await supabase
      .from("carrito")
      .update({
        cantidad: nuevaCantidad,
        lugar_entrega: lugar_entrega || fila.lugar_entrega
      })
      .eq("id", fila.id)
      .eq("email", usuario.email);

    if (errorUpdate) return { ok: false, error: errorUpdate.message };
  } else {
    const { error: errorInsert } = await supabase
      .from("carrito")
      .insert([
        {
          email: usuario.email,
          username: usuario.username ?? usuario.email,
          consola_id,
          consola,
          cantidad: Number(cantidad),
          lugar_entrega
        }
      ]);

    if (errorInsert) return { ok: false, error: errorInsert.message };
  }

  await actualizarContadorCarrito();
  return { ok: true };
}

async function abrirModalCarritoUsuario() {
  const usuario = obtenerUsuarioSesion();
  if (!usuario || !usuario.email || typeof Swal === "undefined") return;

  const items = await obtenerItemsCarritoUsuario();

  if (items.length === 0) {
    await Swal.fire({
      title: `Carrito de ${usuario.username || usuario.email}`,
      text: "Tu carrito está vacío por el momento.",
      icon: "info",
      confirmButtonColor: "#198754"
    });
    return;
  }

  const contenedor = document.createElement("div");
  contenedor.style.textAlign = "left";

  items.forEach((item) => {
    const fila = document.createElement("div");
    fila.className = "d-flex justify-content-between align-items-center border-bottom py-2 gap-2";

    const info = document.createElement("div");
    const nombre = document.createElement("strong");
    nombre.textContent = item.consola;
    const detalle = document.createElement("div");
    detalle.className = "small text-muted";
    detalle.textContent = `Cantidad: ${item.cantidad}${item.lugar_entrega ? ` • Entrega: ${item.lugar_entrega}` : ""}`;
    info.appendChild(nombre);
    info.appendChild(detalle);

    const btnEliminar = document.createElement("button");
    btnEliminar.type = "button";
    btnEliminar.className = "btn btn-sm btn-outline-danger";
    btnEliminar.textContent = "Quitar";
    btnEliminar.addEventListener("click", async () => {
      await supabase
        .from("carrito")
        .delete()
        .eq("id", item.id)
        .eq("email", usuario.email);

      await actualizarContadorCarrito();
      Swal.close();
      abrirModalCarritoUsuario();
    });

    fila.appendChild(info);
    fila.appendChild(btnEliminar);
    contenedor.appendChild(fila);
  });

  const resultado = await Swal.fire({
    title: `Carrito de ${usuario.username || usuario.email}`,
    html: contenedor,
    showCancelButton: true,
    showDenyButton: true,
    confirmButtonText: "Confirmar pedido",
    denyButtonText: "Vaciar carrito",
    cancelButtonText: "Cerrar",
    confirmButtonColor: "#198754",
    denyButtonColor: "#dc3545"
  });

  if (resultado.isDenied) {
    await supabase.from("carrito").delete().eq("email", usuario.email);
    await actualizarContadorCarrito();
    await Swal.fire({
      title: "Carrito vaciado",
      icon: "success",
      confirmButtonColor: "#198754"
    });
  } else if (resultado.isConfirmed) {
    for (const item of items) {
      const { data: consolasData } = await supabase
        .from("consolas")
        .select("id, consola, stock")
        .ilike("consola", item.consola)
        .limit(1);

      const consolaBD = Array.isArray(consolasData) && consolasData.length > 0 ? consolasData[0] : null;
      if (consolaBD && Number(consolaBD.stock ?? 0) >= Number(item.cantidad)) {
        await supabase.from("reservas").insert([
          {
            username: usuario.username || usuario.email,
            email: usuario.email,
            lugar_entrega: item.lugar_entrega || "Por definir",
            consola: consolaBD.consola,
            stock: Number(item.cantidad)
          }
        ]);

        await supabase
          .from("consolas")
          .update({ stock: Number(consolaBD.stock) - Number(item.cantidad) })
          .eq("id", consolaBD.id);
      }
    }

    await supabase.from("carrito").delete().eq("email", usuario.email);
    await actualizarContadorCarrito();

    await Swal.fire({
      title: "¡Pedido confirmado!",
      text: "Tus consolas del carrito se registraron en reservas y se actualizó el stock.",
      icon: "success",
      confirmButtonColor: "#198754"
    });
    window.location.reload();
  }
}

export async function mostrarNombreUsuarioEnBoton(
  selectorSesion = "#btnSesionHeader",
  selectorCerrar = "#btnCerrarSesionHeader",
  selectorCarrito = "#btnCarritoHeader",
  selectorAdmin = "#btnAdminHeader"
) {
  const btnSesion = document.querySelector(selectorSesion);
  const btnCerrar = document.querySelector(selectorCerrar);
  const btnCarrito = document.querySelector(selectorCarrito);
  const btnAdmin = document.querySelector(selectorAdmin);
  const usuario = obtenerUsuarioSesion();

  const haySesion = Boolean(usuario && (usuario.username || usuario.email));
  const esAdmin = haySesion && esAdminUsuario(usuario);

  if (btnSesion) {
    if (haySesion) {
      const spanTexto = btnSesion.querySelector("span");
      const nombreMostrar = usuario.username || usuario.email;
      if (spanTexto) {
        spanTexto.textContent = nombreMostrar;
      } else {
        btnSesion.textContent = nombreMostrar;
      }
      btnSesion.title = `Sesión iniciada como ${nombreMostrar}`;
      btnSesion.setAttribute("aria-label", `Usuario: ${nombreMostrar}`);
      btnSesion.removeAttribute("href");
      if (!btnSesion.dataset.boundSessionClick) {
        btnSesion.dataset.boundSessionClick = "true";
        btnSesion.addEventListener("click", (e) => e.preventDefault());
      }
    } else {
      btnSesion.setAttribute("href", "Login.html");
    }
  }

  if (btnAdmin) {
    btnAdmin.setAttribute("href", "Admin.html");
    if (esAdmin) {
      btnAdmin.classList.remove("d-none");
    } else {
      btnAdmin.classList.add("d-none");
    }
  }

  if (btnCerrar) {
    if (haySesion) {
      btnCerrar.classList.remove("d-none");
      if (!btnCerrar.dataset.boundLogout) {
        btnCerrar.dataset.boundLogout = "true";
        btnCerrar.addEventListener("click", async () => {
          cerrarSesionUsuario();
          if (typeof Swal !== "undefined") {
            await Swal.fire({
              title: "Sesión cerrada",
              text: "Has cerrado sesión correctamente.",
              icon: "success",
              confirmButtonColor: "#198754"
            });
          }
          window.location.reload();
        });
      }
    } else {
      btnCerrar.classList.add("d-none");
    }
  }

  if (btnCarrito) {
    if (haySesion) {
      btnCarrito.classList.remove("d-none");
      await actualizarContadorCarrito();

      if (!btnCarrito.dataset.boundCart) {
        btnCarrito.dataset.boundCart = "true";
        btnCarrito.addEventListener("click", abrirModalCarritoUsuario);
      }
    } else {
      btnCarrito.classList.add("d-none");
    }
  }
}