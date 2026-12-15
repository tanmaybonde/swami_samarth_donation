
import { useEffect, useState } from "react";
import { supabase } from "../../supabase";

export default function MahaprasadManagement() {
  const [dates, setDates] = useState([]);
  const [newDate, setNewDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function loadDates() {
    const { data, error } = await supabase
      .from("mahaprasad_dates")
      .select("*")
      .order("seva_date", { ascending: true });

    if (error) {
      setMessage(error.message);
      return;
    }

    setDates(data || []);
  }

  useEffect(() => {
    loadDates();
  }, []);


  async function addDate(e) {
    e.preventDefault();
    setMessage("");

    if (!newDate) {
      setMessage("Please select a Thursday.");
      return;
    }

    const selectedDate = new Date(`${newDate}T12:00:00`);

    if (selectedDate.getDay() !== 4) {
      setMessage("Please select a Thursday only.");
      return;
    }

    if (newDate <= new Date().toLocaleDateString("en-CA")) {
      setMessage("Please select a future date.");
      return;
    }

    setLoading(true);

    try {
      // 1. Fetch the latest food templates
      const { data: templates, error: templateError } = await supabase
        .from("mahaprasad_food_templates")
        .select("food_type, fixed_amount, is_enabled")
        .order("food_type");

      if (templateError) {
        throw templateError;
      }

      if (!templates || templates.length === 0) {
        throw new Error("No food templates found. Please configure the menu first.");
      }

      // 2. Get the logged-in admin
      const {
        data: { user },
      } = await supabase.auth.getUser();

      // 3. Create the Mahaprasad date
      const { data: dateData, error: dateError } = await supabase
        .from("mahaprasad_dates")
        .insert({
          seva_date: newDate,
          is_open: true,
          created_by: user?.id,
        })
        .select("id")
        .single();

      if (dateError) {
        throw dateError;
      }

      // 4. Copy all current templates to this date
      const foodOptions = templates.map((template) => ({
        mahaprasad_date_id: dateData.id,
        food_type: template.food_type,
        fixed_amount: template.fixed_amount,
        is_enabled: template.is_enabled,
      }));

      const { error: foodError } = await supabase
        .from("mahaprasad_food_options")
        .insert(foodOptions);

      if (foodError) {
        // Remove the newly created date if food options could not be added
        await supabase
          .from("mahaprasad_dates")
          .delete()
          .eq("id", dateData.id);

        throw foodError;
      }

      setMessage("Mahaprasad date and food options added successfully.");
      setNewDate("");
      await loadDates();

    } catch (error) {
      setMessage(
        error.code === "23505"
          ? "This Thursday is already configured."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  }


  return (
    <section className="bg-white rounded-2xl border shadow-sm p-5 mt-6">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-800">
          Mahaprasad Management
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Configure upcoming Thursday Mahaprasad seva dates.
        </p>
      </div>

      <form
        onSubmit={addDate}
        className="flex flex-col sm:flex-row gap-3 mb-5"
      >
        <input
          type="date"
          value={newDate}
          onChange={(e) => setNewDate(e.target.value)}
          className="border rounded-xl px-4 py-3"
          required
        />

        <button
          type="submit"
          disabled={loading}
          className="bg-orange-600 hover:bg-orange-700 text-white font-semibold px-5 py-3 rounded-xl disabled:opacity-50"
        >
          {loading ? "Adding..." : "Add Thursday"}
        </button>
      </form>

      {message && (
        <p className="text-sm mb-4 text-orange-700">{message}</p>
      )}

      <h3 className="font-semibold text-slate-700 mb-3">
        Configured Dates
      </h3>

      {dates.length === 0 ? (
        <p className="text-sm text-slate-500">
          No Mahaprasad dates configured yet.
        </p>
      ) : (
        <div className="space-y-2">
          {dates.map((date) => (
            <div
              key={date.id}
              className="flex justify-between items-center border rounded-xl p-3"
            >
              <span className="font-medium text-slate-700">
                {new Date(`${date.seva_date}T12:00:00`).toLocaleDateString(
                  "en-IN",
                  {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }
                )}
              </span>

              <span className={`text-xs font-semibold px-3 py-1 rounded-full ${date.is_open
                  ? "bg-green-100 text-green-700"
                  : "bg-slate-100 text-slate-600"
                }`}>
                {date.is_open ? "Open" : "Closed"}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
