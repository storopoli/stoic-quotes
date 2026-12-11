{
  description = "Stoic Quotes";
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.11";
    nixpkgs-unstable.url = "github:NixOS/nixpkgs/nixos-unstable";

    rust-overlay = {
      url = "github:oxalica/rust-overlay";
      inputs = {
        nixpkgs.follows = "nixpkgs";
      };
    };

    flake-utils.url = "github:numtide/flake-utils";

    pre-commit-hooks = {
      url = "github:cachix/pre-commit-hooks.nix";
      inputs = {
        nixpkgs.follows = "nixpkgs";
      };
    };
  };

  outputs =
    {
      self,
      nixpkgs,
      nixpkgs-unstable,
      rust-overlay,
      flake-utils,
      pre-commit-hooks,
      ...
    }:
    flake-utils.lib.eachDefaultSystem (
      system:
      let
        overlays = [ (import rust-overlay) ];

        pkgs = import nixpkgs { inherit system overlays; };
        pkgs-unstable = import nixpkgs-unstable { inherit system overlays; };

        rust = pkgs.rust-bin.fromRustupToolchainFile ./rust-toolchain.toml;

        package_version = (builtins.fromTOML (builtins.readFile ./Cargo.toml)).package.version;

        buildInputs = with pkgs; [
          bashInteractive
          rust
          openssl
          tailwindcss
          pkgs-unstable.dioxus-cli
        ];
        nativeBuildInputs = with pkgs; [ pkg-config ];
      in
      with pkgs;
      {
        checks = {
          pre-commit-check = pre-commit-hooks.lib.${system}.run {
            src = ./.;
            hooks = {
              typos.enable = true;
              rustfmt.enable = true;
              clippy.enable = true;
              nixfmt.enable = true;
            };
          };
        };

        devShells.default =
          let
            # pre-commit-checks
            _shellHook = (self.checks.${system}.pre-commit-check.shellHook or "");
          in
          mkShell {
            inherit buildInputs;

            shellHook = "${_shellHook}";
          };

        packages.default = import ./build.nix {
          inherit (pkgs) lib rustPlatform;
          inherit
            rust
            buildInputs
            nativeBuildInputs
            package_version
            ;
        };
      }
    )
    // {
      overlays.default = final: prev: {
        stoicquotes = self.packages.${final.stdenv.hostPlatform.system}.default;
      };
    };
}
