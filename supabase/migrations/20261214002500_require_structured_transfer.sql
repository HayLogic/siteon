create or replace function public.set_onboarding_settings(version text, body text, idram text, telcell text, bank text, bank_name text, bank_account text, bank_recipient text, card_number text, cardholder text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not private.is_team() then raise insufficient_privilege; end if;
  bank_name:=btrim(bank_name);
  bank_account:=btrim(bank_account);
  bank_recipient:=btrim(bank_recipient);
  card_number:=btrim(card_number);
  cardholder:=btrim(cardholder);
  if num_nonnulls(nullif(bank_name,''),nullif(bank_account,''),nullif(bank_recipient,'')) not in (0,3)
    or num_nonnulls(nullif(card_number,''),nullif(cardholder,'')) not in (0,2)
    or length(coalesce(bank_name,''))>120 or length(coalesce(bank_account,''))>60
    or length(coalesce(bank_recipient,''))>120 or length(coalesce(cardholder,''))>120
    or (nullif(bank_account,'') is not null and bank_account !~ '^[[:alnum:] -]{1,60}$')
    or (nullif(card_number,'') is not null and (card_number !~ '^[0-9 -]{13,25}$'
      or length(regexp_replace(card_number,'[^0-9]','','g')) not between 13 and 19))
  then raise invalid_parameter_value; end if;
  if length(coalesce(idram,''))>1000 or length(coalesce(telcell,''))>1000 or length(coalesce(bank,''))>2000 or
    (nullif(idram,'') is not null and not private.valid_wallet_value(idram)) or
    (nullif(telcell,'') is not null and not private.valid_wallet_value(telcell)) or
    (coalesce(bank_account,'')='' and coalesce(card_number,'')='') then raise invalid_parameter_value; end if;
  if nullif(version,'') is not null or nullif(body,'') is not null then
    if coalesce(version,'') !~ '^[A-Za-z0-9._-]{1,40}$' or length(coalesce(btrim(body),'')) not between 1 and 24000 then raise invalid_parameter_value; end if;
    insert into private.onboarding_terms values(version,btrim(body),clock_timestamp());
  end if;
  insert into private.onboarding_payment_settings(idram,telcell,bank_transfer,bank_name,bank_account,bank_recipient,card_number,cardholder)
    values(nullif(idram,''),nullif(telcell,''),nullif(btrim(bank),''),nullif(bank_name,''),nullif(bank_account,''),nullif(bank_recipient,''),nullif(card_number,''),nullif(cardholder,''))
  on conflict on constraint onboarding_payment_settings_pkey do update
    set idram=excluded.idram,telcell=excluded.telcell,bank_transfer=excluded.bank_transfer,
      bank_name=excluded.bank_name,bank_account=excluded.bank_account,bank_recipient=excluded.bank_recipient,
      card_number=excluded.card_number,cardholder=excluded.cardholder;
  insert into public.audit_log(actor_id,action,entity,after)
  values(auth.uid(),'update','onboarding_settings',jsonb_build_object('contract_version',version));
end
$$;
