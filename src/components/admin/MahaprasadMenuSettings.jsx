
import { useEffect, useState } from "react";
import { supabase } from "../../supabase";

export default function MahaprasadMenuSettings() {
  const [menus, setMenus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);

  const [newFoodName, setNewFoodName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  // Ingredient popup states
  const [selectedMenu, setSelectedMenu] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [originalMaterialIds, setOriginalMaterialIds] = useState([]);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [savingMaterials, setSavingMaterials] = useState(false);
  const [materialMessage, setMaterialMessage] = useState("");
  const [materialError, setMaterialError] = useState(false);

  async function loadMenus() {
    setLoading(true);
    setError(false);

    const { data, error } = await supabase
      .from("mahaprasad_food_templates")
      .select("*")
      .order("food_type");

    if (error) {
      setMessage(error.message);
      setError(true);
    } else {
      setMenus(data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadMenus();
  }, []);

  function updateMenu(id, field, value) {
    setMenus((previous) =>
      previous.map((menu) =>
        menu.id === id ? { ...menu, [field]: value } : menu
      )
    );
  }

  async function addFoodItem() {
    const foodName = newFoodName.trim();

    if (!foodName) {
      setMessage("Please enter a food item name.");
      setError(true);
      return;
    }

    const alreadyExists = menus.some(
      (menu) => menu.food_type.toLowerCase() === foodName.toLowerCase()
    );

    if (alreadyExists) {
      setMessage("This food item already exists.");
      setError(true);
      return;
    }

    setAdding(true);
    setMessage("");
    setError(false);

    const { error } = await supabase
      .from("mahaprasad_food_templates")
      .insert({
        food_type: foodName,
        is_enabled: false,
        fixed_amount: null,
      });

    if (error) {
      setMessage(error.message);
      setError(true);
    } else {
      setNewFoodName("");
      await loadMenus();
      setMessage(`${foodName} added successfully!`);
    }

    setAdding(false);
  }

  async function saveMenus() {
    setMessage("");
    setError(false);

    for (const menu of menus) {
      if (menu.is_enabled) {
        const amount = Number(menu.fixed_amount);

        if (!Number.isFinite(amount) || amount <= 0) {
          setMessage(`Enter a valid amount for ${menu.food_type}.`);
          setError(true);
          return;
        }
      }
    }

    setSaving(true);

    for (const menu of menus) {
      const { error } = await supabase
        .from("mahaprasad_food_templates")
        .update({
          is_enabled: menu.is_enabled,
          fixed_amount: menu.is_enabled
            ? Number(menu.fixed_amount)
            : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", menu.id);

      if (error) {
        setMessage(error.message);
        setError(true);
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    await loadMenus();
    setMessage("Default Mahaprasad menu saved successfully!");
  }

  // Open ingredient popup and load saved ingredients
  async function openIngredients(menu) {
    setSelectedMenu(menu);
    setMaterials([]);
    setOriginalMaterialIds([]);
    setMaterialMessage("");
    setMaterialError(false);
    setLoadingMaterials(true);

    const { data, error } = await supabase
      .from("mahaprasad_material_templates")
      .select("*")
      .eq("food_template_id", menu.id)
      .order("display_order");

    if (error) {
      setMaterialMessage(error.message);
      setMaterialError(true);
    } else {
      setMaterials(data || []);
      setOriginalMaterialIds((data || []).map((item) => item.id));
    }

    setLoadingMaterials(false);
  }

  function closeIngredients() {
    setSelectedMenu(null);
    setMaterials([]);
    setOriginalMaterialIds([]);
    setMaterialMessage("");
  }

  function updateMaterial(index, field, value) {
    setMaterials((previous) =>
      previous.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addMaterial() {
    setMaterials((previous) => [
      ...previous,
      {
        id: null,
        tempId: Date.now(),
        material_name: "",
        quantity: "",
        unit: "",
        display_order: previous.length,
      },
    ]);
  }

  function removeMaterial(index) {
    setMaterials((previous) =>
      previous.filter((_, i) => i !== index)
    );
  }

  // Save ingredient changes
  async function saveMaterials() {
    setMaterialMessage("");
    setMaterialError(false);

    if (!materials.length) {
      setMaterialMessage("Please add at least one ingredient.");
      setMaterialError(true);
      return;
    }

    for (const item of materials) {
      if (!item.material_name.trim()) {
        setMaterialMessage("Enter a name for every ingredient.");
        setMaterialError(true);
        return;
      }

      if (!Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0) {
        setMaterialMessage(`Enter a valid quantity for ${item.material_name}.`);
        setMaterialError(true);
        return;
      }

      if (!item.unit.trim()) {
        setMaterialMessage(`Enter a unit for ${item.material_name}.`);
        setMaterialError(true);
        return;
      }
    }

    setSavingMaterials(true);

    // Update existing ingredients and insert new ones
    for (let index = 0; index < materials.length; index++) {
      const item = materials[index];

      const payload = {
        material_name: item.material_name.trim(),
        quantity: Number(item.quantity),
        unit: item.unit.trim(),
        display_order: index,
      };

      let result;

      if (item.id) {
        result = await supabase
          .from("mahaprasad_material_templates")
          .update(payload)
          .eq("id", item.id)
          .eq("food_template_id", selectedMenu.id);
      } else {
        result = await supabase
          .from("mahaprasad_material_templates")
          .insert({
            ...payload,
            food_template_id: selectedMenu.id,
          });
      }

      if (result.error) {
        setMaterialMessage(result.error.message);
        setMaterialError(true);
        setSavingMaterials(false);
        return;
      }
    }

    // Delete ingredients removed by the admin
    const currentIds = materials
      .filter((item) => item.id)
      .map((item) => item.id);

    const removedIds = originalMaterialIds.filter(
      (id) => !currentIds.includes(id)
    );

    if (removedIds.length > 0) {
      const { error } = await supabase
        .from("mahaprasad_material_templates")
        .delete()
        .in("id", removedIds)
        .eq("food_template_id", selectedMenu.id);

      if (error) {
        setMaterialMessage(error.message);
        setMaterialError(true);
        setSavingMaterials(false);
        return;
      }
    }

    setSavingMaterials(false);
    setMaterialMessage("Ingredients saved successfully!");

    // Reload the saved list to get database IDs
    await openIngredients(selectedMenu);
    setMaterialMessage("Ingredients saved successfully!");
  }

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 mt-6 shadow-sm">

      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-800">
          Default Mahaprasad Menu
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Manage the regular Thursday menu and sponsorship amounts.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">
          Loading menu settings...
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {menus.map((menu) => (
              <div
                key={menu.id}
                className="border border-slate-200 rounded-2xl p-5"
              >
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800">
                      {menu.food_type}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Thursday Mahaprasad
                    </p>
                  </div>

                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={menu.is_enabled}
                      onChange={(e) =>
                        updateMenu(menu.id, "is_enabled", e.target.checked)
                      }
                      className="w-4 h-4 accent-orange-600"
                    />
                    Enabled
                  </label>
                </div>

                {menu.is_enabled ? (
                  <div className="mb-4">
                    <label className="block text-sm font-semibold text-slate-600 mb-2">
                      Sponsorship Amount
                    </label>

                    <div className="relative">
                      <span className="absolute left-4 top-3 text-slate-500">
                        ₹
                      </span>

                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={menu.fixed_amount ?? ""}
                        onChange={(e) =>
                          updateMenu(menu.id, "fixed_amount", e.target.value)
                        }
                        placeholder="Enter amount"
                        className="w-full border border-slate-300 rounded-xl pl-9 pr-4 py-3 outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 bg-slate-50 p-3 rounded-xl mb-4">
                    This food option is currently disabled.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => openIngredients(menu)}
                  className="w-full border border-orange-200 text-orange-700 hover:bg-orange-50 px-4 py-2.5 rounded-xl text-sm font-semibold"
                >
                  <span className="inline-flex items-center gap-2">
                    <span>☷</span>
                    Manage Ingredients
                  </span>
                </button>
              </div>
            ))}
          </div>

          {/* Add New Food Item */}
          <div className="mt-6 border border-dashed border-orange-300 bg-orange-50/50 rounded-2xl p-5">
            <h3 className="font-bold text-slate-800">
              Add New Food Item
            </h3>

            <p className="text-sm text-slate-500 mt-1 mb-4">
              Add another food option to your regular Thursday menu.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newFoodName}
                onChange={(e) => setNewFoodName(e.target.value)}
                placeholder="Enter food name (e.g. Puri Bhaji)"
                className="flex-1 border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-orange-500"
              />

              <button
                onClick={addFoodItem}
                disabled={adding}
                className="bg-orange-600 hover:bg-orange-700 text-white px-6 py-3 rounded-xl font-semibold disabled:opacity-50"
              >
                {adding ? "Adding..." : "+ Add Food Item"}
              </button>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={saveMenus}
              disabled={saving || adding}
              className="bg-orange-600 hover:bg-orange-700 text-white px-6 py-3 rounded-xl font-semibold disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Default Menu"}
            </button>
          </div>
        </>
      )}

      {message && (
        <div className={`mt-4 p-3 rounded-xl text-sm ${
          error
            ? "bg-red-50 text-red-700"
            : "bg-green-50 text-green-700"
        }`}>
          {message}
        </div>
      )}

      {/* Ingredient Management Popup */}
      {selectedMenu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl">

            <div className="sticky top-0 bg-white border-b border-slate-200 p-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  Manage Ingredients
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  {selectedMenu.food_type}
                </p>
              </div>

              <button
                type="button"
                onClick={closeIngredients}
                className="text-slate-500 hover:text-slate-800 text-2xl px-2"
                aria-label="Close popup"
              >
                ×
              </button>
            </div>

            <div className="p-5">
              {loadingMaterials ? (
                <p className="text-sm text-slate-500">
                  Loading ingredients...
                </p>
              ) : (
                <>
                  <p className="text-sm text-slate-500 mb-4">
                    Add the complete quantities required for this food item.
                    Devotees choosing Material Seva will be expected to arrange
                    all these ingredients.
                  </p>

                  {materials.length === 0 && (
                    <div className="text-center bg-slate-50 rounded-xl p-6 mb-4">
                      <p className="text-sm text-slate-500">
                        No ingredients added yet.
                      </p>
                    </div>
                  )}

                  <div className="space-y-3">
                    {materials.map((item, index) => (
                      <div
                        key={item.id || item.tempId}
                        className="border border-slate-200 rounded-xl p-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                          <div className="sm:col-span-5">
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                              Ingredient
                            </label>
                            <input
                              type="text"
                              value={item.material_name}
                              onChange={(e) =>
                                updateMaterial(index, "material_name", e.target.value)
                              }
                              placeholder="e.g. Rice"
                              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-orange-500"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                              Quantity
                            </label>
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={item.quantity}
                              onChange={(e) =>
                                updateMaterial(index, "quantity", e.target.value)
                              }
                              placeholder="10"
                              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-orange-500"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="block text-xs font-semibold text-slate-600 mb-1">
                              Unit
                            </label>
                            <input
                              type="text"
                              value={item.unit}
                              onChange={(e) =>
                                updateMaterial(index, "unit", e.target.value)
                              }
                              placeholder="kg, litre, packet"
                              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 outline-none focus:ring-2 focus:ring-orange-500"
                            />
                          </div>

                          <div className="sm:col-span-1">
                            <button
                              type="button"
                              onClick={() => removeMaterial(index)}
                              className="w-full text-red-600 hover:bg-red-50 rounded-lg py-2.5"
                              title="Remove ingredient"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={addMaterial}
                    className="mt-4 w-full border border-dashed border-orange-300 text-orange-700 hover:bg-orange-50 rounded-xl px-4 py-3 font-semibold text-sm"
                  >
                    + Add Ingredient
                  </button>
                </>
              )}

              {materialMessage && (
                <div className={`mt-4 p-3 rounded-xl text-sm ${
                  materialError
                    ? "bg-red-50 text-red-700"
                    : "bg-green-50 text-green-700"
                }`}>
                  {materialMessage}
                </div>
              )}
            </div>

            <div className="sticky bottom-0 bg-white border-t border-slate-200 p-5 flex flex-col-reverse sm:flex-row justify-end gap-3">
              <button
                type="button"
                onClick={closeIngredients}
                className="border border-slate-300 text-slate-700 px-5 py-3 rounded-xl font-semibold"
              >
                Close
              </button>

              <button
                type="button"
                onClick={saveMaterials}
                disabled={savingMaterials || loadingMaterials}
                className="bg-orange-600 hover:bg-orange-700 text-white px-6 py-3 rounded-xl font-semibold disabled:opacity-50"
              >
                {savingMaterials ? "Saving..." : "Save Ingredients"}
              </button>
            </div>
          </div>
        </div>
      )}

    </section>
  );
}
