import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { brl } from "../lib/api";
import { Loader2, CheckCircle2, XCircle, Scissors } from "lucide-react";
import { Button } from "../components/ui/button";

export default function PaymentResult({ status }) {
  const navigate = useNavigate();
  const [state, setState] = useState(status === "cancel" ? "cancel" : "checking");

  useEffect(() => {
    if (status === "cancel") return;
    const params = new URLSearchParams(window.location.search);
    const sid = params.get("session_id");
    if (!sid) { setState("error"); return; }
    let tries = 0;
    const poll = async () => {
      tries += 1;
      try {
        const { data } = await api.get(`/payments/status/${sid}`);
        if (data.payment_status === "paid") { setState("success"); return; }
        if (data.status === "expired" || tries > 10) { setState("error"); return; }
      } catch { setState("error"); return; }
      setTimeout(poll, 2000);
    };
    poll();
  }, [status]);

  return (
    <div className="min-h-screen flex items-center justify-center px-5">
      <div className="text-center max-w-md">
        {state === "checking" && (
          <>
            <Loader2 className="w-12 h-12 text-[#D4AF37] animate-spin mx-auto" />
            <p className="font-mono text-xs uppercase tracking-widest text-zinc-500 mt-6">Confirmando pagamento...</p>
          </>
        )}
        {state === "success" && (
          <>
            <CheckCircle2 className="w-16 h-16 text-[#D4AF37] mx-auto" />
            <h1 className="font-serif text-4xl mt-6">Agendamento confirmado!</h1>
            <p className="text-zinc-500 mt-3">Seu horário foi reservado e o pagamento aprovado. Nos vemos na cadeira.</p>
            <Button onClick={() => navigate("/painel")} data-testid="payment-go-dashboard"
              className="mt-8 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold px-8">
              Ver meus agendamentos
            </Button>
          </>
        )}
        {(state === "cancel" || state === "error") && (
          <>
            <XCircle className="w-16 h-16 text-zinc-500 mx-auto" />
            <h1 className="font-serif text-4xl mt-6">{state === "cancel" ? "Pagamento cancelado" : "Algo deu errado"}</h1>
            <p className="text-zinc-500 mt-3">Seu horário não foi confirmado. Você pode tentar novamente.</p>
            <Button onClick={() => navigate("/agendar")} data-testid="payment-retry"
              className="mt-8 rounded-full bg-[#D4AF37] text-black hover:bg-[#FBE18D] font-semibold px-8">
              Tentar novamente
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
