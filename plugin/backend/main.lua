local logger     = require("logger")
local millennium = require("millennium")

local function on_load()
    logger:info("Steam Roulette v1.0.0 loaded (Millennium " .. tostring(millennium.version()) .. ")")
    millennium.ready()
end

local function on_frontend_loaded()
    logger:info("Steam Roulette: frontend ready")
end

local function on_unload()
    logger:info("Steam Roulette unloaded")
end

return {
    on_load = on_load,
    on_frontend_loaded = on_frontend_loaded,
    on_unload = on_unload,
}
