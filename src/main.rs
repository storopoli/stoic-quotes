//! # Stoic Quotes
//!
//! `stoic-quotes` is a client-side WebAssembly web app that displays stoic
//! quotes with reactivity powered by [`dioxus`](https://dioxuslabs.com)
//! (no YAVASCRIPT!).

#![allow(non_snake_case)]

use dioxus::launch;
#[cfg(debug_assertions)]
use dioxus::logger::tracing::{Level, info};

mod app;
mod component;
mod data;

use app::App;

pub fn main() {
    #[cfg(debug_assertions)]
    {
        // init logger for Dioxus
        dioxus::logger::init(Level::INFO).expect("failed to init logger");
    }
    // launch the web app
    #[cfg(debug_assertions)]
    info!("Launching Stoic Quotes app");
    launch(App);
}
