try:
    from .server import main
except (ImportError, ValueError):
    from server import main

if __name__ == "__main__":
    main()

